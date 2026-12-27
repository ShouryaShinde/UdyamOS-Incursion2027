import fs from "fs";
import path from "path";

const OCR_API_URL = process.env.OCR_API_URL || "http://127.0.0.1:8000/ocr";

const EXT_TO_MIME = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

/**
 * Sends an invoice image (in-memory Buffer or legacy local file path)
 * to the Python FastAPI OCR service and returns the extracted text transcript.
 *
 * @param {string | { buffer: Buffer, filename?: string, mimetype?: string }} input
 * @returns {Promise<{ transcript: string, modelMode: string }>}
 */
export async function extractInvoiceText(input) {
  let fileBuffer;
  let fileName;
  let mimeType;

  if (typeof input === "string") {
    if (!input || !fs.existsSync(input)) {
      throw new Error(`Invoice image not found at path: ${input}`);
    }
    fileBuffer = fs.readFileSync(input);
    fileName = path.basename(input);
    const ext = path.extname(fileName).toLowerCase();
    mimeType = EXT_TO_MIME[ext] || "image/png";
  } else if (input && Buffer.isBuffer(input.buffer)) {
    fileBuffer = input.buffer;
    fileName = path.basename(input.filename || "invoice.png");
    const ext = path.extname(fileName).toLowerCase();
    mimeType = input.mimetype || EXT_TO_MIME[ext] || "image/png";
  } else {
    throw new Error("Invoice image buffer or valid file path is required for OCR.");
  }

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
