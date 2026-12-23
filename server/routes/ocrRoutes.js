import express from "express";
import { handleInvoiceOCR } from "../controllers/ocrController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();
router.use(requireAuth);

// POST /api/ocr/extract
router.post("/extract", upload.single("invoice"), handleInvoiceOCR);

export default router;