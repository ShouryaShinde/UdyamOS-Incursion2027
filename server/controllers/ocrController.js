import { extractInvoiceText } from "../services/ocrService.js";
import { extractStructuredInvoice } from "../services/invoiceExtraction/llmExtractor.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * POST /api/ocr/extract
 * Expects auth + Multer middleware to run first and attach `req.file`.
 * Stores the image locally under /uploads, runs OCR, then runs Groq Cloud
 * structured extraction (`openai/gpt-oss-20b`) and returns validated paise-normalized JSON.
 */
export const handleInvoiceOCR = asyncHandler(async (req, res) => {
    if (!req.file) {
        throw new AppError(
            400,
            "No invoice image uploaded. Please attach an image file under the 'invoice' field."
        );
    }

    const { transcript, modelMode } = await extractInvoiceText(req.file.path);
    const ocrText = typeof transcript === "string" ? transcript : "";
    const structuredData = await extractStructuredInvoice(ocrText);
    const invoiceImageUrl = `/uploads/${req.file.filename}`;

    return res.status(200).json({
        success: true,
        filename: req.file.originalname,
        modelMode,
        transcript: ocrText,
        ocrText,
        structuredData,
        invoiceImageUrl
    });
});
