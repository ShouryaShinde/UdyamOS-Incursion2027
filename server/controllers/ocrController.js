import { extractInvoiceText } from "../services/ocrService.js";

/**
 * POST /api/ocr/extract
 * Expects Multer middleware to run first and attach `req.file`.
 */
export async function handleInvoiceOCR(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No invoice image uploaded. Please attach a file.",
      });
    }

    const { transcript, modelMode } = await extractInvoiceText(req.file.path);

    return res.status(200).json({
      success: true,
      filename: req.file.originalname,
      modelMode,
      transcript,
    });
  } catch (error) {
    console.error("OCR Controller Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to extract text from invoice image.",
      error: error.message,
    });
  }
}