import express from "express";
import { handleInvoiceOCR } from "../controllers/ocrController.js";
// import upload from "../middleware/uploadMiddleware.js"; // <-- plug in teammate's Multer middleware here

const router = express.Router();

// POST /api/ocr/extract
// Once Multer is ready, uncomment the middleware line:
// router.post("/extract", upload.single("invoice"), handleInvoiceOCR);
router.post("/extract", handleInvoiceOCR);

export default router;