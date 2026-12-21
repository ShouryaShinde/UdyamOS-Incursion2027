import io
import os
import tempfile
from contextlib import asynccontextmanager
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse
from PIL import Image

# Global holder for the loaded OCR pipeline
ocr_pipeline = None
MAX_IMAGE_DIM = 1280  # Keeps VRAM usage safe on RTX 3050 6 GB


def load_ocr_model():
    """
    Loads PaddleOCR-VL if available; falls back cleanly to standard PaddleOCR
    if VL initialization fails (e.g. VRAM or package mismatch).
    """
    global ocr_pipeline
    try:
        from paddleocr import PaddleOCRVL
        print("Loading PaddleOCR-VL on GPU...")
        ocr_pipeline = ("vl", PaddleOCRVL(device="gpu:0"))
        print("PaddleOCR-VL loaded successfully.")
    except Exception as e:
        print(f"PaddleOCR-VL failed to load ({e}). Falling back to standard PaddleOCR...")
        from paddleocr import PaddleOCR
        ocr_pipeline = ("standard", PaddleOCR(use_angle_cls=True, lang="en"))
        print("Standard PaddleOCR loaded successfully.")


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_ocr_model()
    yield


app = FastAPI(title="UdyamOS OCR Service", lifespan=lifespan)


@app.get("/health")
def health_check():
    mode = ocr_pipeline[0] if ocr_pipeline else "unloaded"
    return {"status": "ok", "model_mode": mode}


def extract_text_from_vl(image_path: str) -> str:
    """Runs PaddleOCR-VL and flattens the structured output into a text transcript."""
    _, model = ocr_pipeline
    output = model.predict(image_path)
    lines = []
    for res in output:
        if hasattr(res, "markdown") and isinstance(res.markdown, dict):
            md_text = res.markdown.get("markdown_texts", "")
            if md_text:
                lines.append(md_text)
        elif hasattr(res, "res") and isinstance(res.res, dict):
            lines.append(str(res.res))
        else:
            lines.append(str(res))
    return "\n".join(lines).strip()


def extract_text_from_standard(image_path: str) -> str:
    """Runs standard PaddleOCR and joins detected lines into a transcript."""
    _, model = ocr_pipeline
    result = model.ocr(image_path, cls=True)
    lines = []
    if result and result[0]:
        for line in result[0]:
            text = line[1][0]
            lines.append(text)
    return "\n".join(lines).strip()


@app.post("/ocr")
async def process_invoice(file: UploadFile = File(...)):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image.")

    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")

        # Resize large photos to stay safely within 6 GB VRAM
        image.thumbnail((MAX_IMAGE_DIM, MAX_IMAGE_DIM))

        # Save to a temporary PNG file for PaddleOCR
        with tempfile.NamedTemporaryFile(delete=False, suffix=".png") as tmp:
            temp_path = tmp.name
            image.save(temp_path, format="PNG")

        try:
            mode, _ = ocr_pipeline
            if mode == "vl":
                transcript = extract_text_from_vl(temp_path)
            else:
                transcript = extract_text_from_standard(temp_path)
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

        return JSONResponse(
            content={
                "success": True,
                "filename": file.filename,
                "model_mode": ocr_pipeline[0],
                "transcript": transcript,
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"OCR processing failed: {str(e)}")
