import express from "express";
import { handleInvoiceOCR } from "../controllers/ocrController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { handleInvoiceUpload } from "../middleware/upload.js";

const router = express.Router();
router.use(requireAuth);

// POST /api/ocr/extract
router.post("/extract", handleInvoiceUpload, handleInvoiceOCR);

export default router;