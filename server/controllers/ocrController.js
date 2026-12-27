import crypto from "crypto";
import { extractInvoiceText } from "../services/ocrService.js";
import { extractStructuredInvoice } from "../services/invoiceExtraction/llmExtractor.js";
import { uploadInvoiceToS3 } from "../services/s3Service.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const OCR_IMAGE_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp"
]);

/**
 * POST /api/ocr/extract
 * Expects auth + Multer memoryStorage middleware (`handleInvoiceUpload`) to attach `req.file`.
 * Runs OCR on the in-memory image buffer, uploads the image to AWS S3 (returning its S3 key
 * as `invoiceImageUrl` and a presigned URL as `invoicePreviewUrl`), and extracts structured JSON
 * via Groq Cloud (`openai/gpt-oss-20b`).
 */
export const handleInvoiceOCR = asyncHandler(async (req, res) => {
    if (!req.file || !Buffer.isBuffer(req.file.buffer)) {
        throw new AppError(
            400,
            "No invoice image uploaded. Please attach an image file under the 'invoice' field."
        );
    }

    if (!OCR_IMAGE_MIME_TYPES.has(req.file.mimetype)) {
        throw new AppError(
            400,
            "OCR extraction currently supports JPG, PNG, and WEBP invoice images."
        );
    }

    const fileHash = crypto.createHash("sha256").update(req.file.buffer).digest("hex");

    const { transcript, modelMode } = await extractInvoiceText({
        buffer: req.file.buffer,
        filename: req.file.originalname,
        mimetype: req.file.mimetype
    });

    const ocrText = typeof transcript === "string" ? transcript : "";
    const [structuredData, s3Upload] = await Promise.all([
        extractStructuredInvoice(ocrText),
        uploadInvoiceToS3({
            buffer: req.file.buffer,
            mimetype: req.file.mimetype,
            originalname: req.file.originalname,
            shopOwnerId: req.user?._id
        })
    ]);

    return res.status(200).json({
        success: true,
        filename: req.file.originalname,
        modelMode,
        transcript: ocrText,
        ocrText,
        structuredData,
        fileHash,
        invoiceImageKey: s3Upload.key,
        invoiceImageUrl: s3Upload.key,
        invoicePreviewUrl: s3Upload.signedUrl
    });
});
