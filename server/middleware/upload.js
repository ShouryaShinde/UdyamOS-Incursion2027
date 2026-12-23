import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import multer from "multer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOAD_DIR = path.resolve(__dirname, "..", "uploads");

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
]);

const ALLOWED_EXTENSIONS = new Map([
    [".jpg", "image/jpeg"],
    [".jpeg", "image/jpeg"],
    [".png", "image/png"],
    [".webp", "image/webp"],
    [".pdf", "application/pdf"],
]);

const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });
        cb(null, UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
        const rawExt = path.extname(file.originalname || "").toLowerCase();
        const safeExt = ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : ".bin";
        const uniqueName = `invoice-${Date.now()}-${crypto.randomUUID()}${safeExt}`;
        cb(null, uniqueName);
    },
});

const fileFilter = (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const mimeOk = ALLOWED_MIME_TYPES.has(file.mimetype);
    const extOk = ALLOWED_EXTENSIONS.has(ext);

    if (mimeOk && extOk) {
        cb(null, true);
        return;
    }

    const err = new Error(
        "Only JPG, PNG, WEBP, and PDF invoice files are allowed."
    );
    err.statusCode = 400;
    cb(err, false);
};

export const uploadInvoice = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1,
    },
});

export const handleInvoiceUpload = (req, res, next) => {
    uploadInvoice.single("invoice")(req, res, (err) => {
        if (!err) {
            next();
            return;
        }

        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                res.status(400).json({
                    error: "File is too large. Maximum allowed size is 10 MB.",
                });
                return;
            }
            if (err.code === "LIMIT_UNEXPECTED_FILE") {
                res.status(400).json({
                    error: 'Unexpected file field. Upload the file under the field name "invoice".',
                });
                return;
            }
            res.status(400).json({ error: err.message });
            return;
        }

        res.status(err.statusCode || 400).json({
            error: err.message || "Invalid invoice upload.",
        });
    });
};
