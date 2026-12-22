import fs from "fs";
import path from "path";

const OCR_API_URL = process.env.OCR_API_URL || "http://127.0.0.1:8000/ocr";

/**
 * Sends a locally saved invoice image to the Python FastAPI OCR service
 * and returns the extracted text transcript.
 *
 * @param {string} imagePath - Path to the image saved by Multer
 * @returns {Promise<{ transcript: string, modelMode: string }>}
 */
export async function extractInvoiceText(imagePath) {
  if (!imagePath || !fs.existsSync(imagePath)) {
    throw new Error(`Invoice image not found at path: ${imagePath}`);
  }

  const fileBuffer = fs.readFileSync(imagePath);
  const fileName = path.basename(imagePath);
  const ext = path.extname(fileName).toLowerCase();

  const mimeMap = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
  };
  const mimeType = mimeMap[ext] || "image/png";

  const formData = new FormData();
  formData.append("file", new Blob([fileBuffer], { type: mimeType }), fileName);

  const response = await fetch(OCR_API_URL, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OCR service error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return {
    transcript: data.transcript,
    modelMode: data.model_mode,
  };
}
