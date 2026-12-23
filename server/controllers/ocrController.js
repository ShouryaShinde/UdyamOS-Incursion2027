import fs from "fs/promises";
import { extractInvoiceText } from "../services/ocrService.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * POST /api/ocr/extract
 * Expects auth + Multer middleware to run first and attach `req.file`.
 */
export const handleInvoiceOCR = asyncHandler(async (req, res) => {
    if (!req.file) {
        throw new AppError(400, "No invoice image uploaded. Please attach an image file under the 'invoice' field.");
    }

    const tempPath = req.file.path;
    try {
        const { transcript, modelMode } = await extractInvoiceText(tempPath);

        return res.status(200).json({
            success: true,
            filename: req.file.originalname,
            modelMode,
            transcript
        });
    } finally {
        if (tempPath) {
            await fs.unlink(tempPath).catch(() => {});
        }
    }
});