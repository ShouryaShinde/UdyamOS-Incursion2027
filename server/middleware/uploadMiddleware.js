import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import multer from "multer";
import { AppError } from "../utils/AppError.js";

const UPLOAD_TEMP_DIR = path.join(os.tmpdir(), "udyamos-ocr-uploads");
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp"
]);

const ALLOWED_EXTENSIONS = new Set([
    ".jpg",
    ".jpeg",
    ".png",
    ".webp"
]);

const MIME_TO_EXT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
};

fs.mkdirSync(UPLOAD_TEMP_DIR, { recursive: true });

const storage = multer.diskStorage({
    destination(_req, _file, cb) {
        fs.mkdirSync(UPLOAD_TEMP_DIR, { recursive: true });
        cb(null, UPLOAD_TEMP_DIR);
    },
    filename(_req, file, cb) {
        const originalExt = path.extname(file.originalname || "").toLowerCase();
        const safeExt = ALLOWED_EXTENSIONS.has(originalExt)
            ? originalExt
            : MIME_TO_EXT[file.mimetype] || ".png";
        cb(null, `${crypto.randomUUID()}${safeExt}`);
    }
});

function fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const validMime = ALLOWED_MIME_TYPES.has(file.mimetype);
    const validExt = !ext || ALLOWED_EXTENSIONS.has(ext);

    if (!validMime || !validExt) {
        return cb(
            new AppError(
                400,
                "Invalid file type. Only JPG, JPEG, PNG, and WEBP invoice images are allowed."
            ),
            false
        );
    }

    return cb(null, true);
}

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: MAX_FILE_SIZE_BYTES,
        files: 1
    }
});

export { MAX_FILE_SIZE_BYTES, UPLOAD_TEMP_DIR };
export default upload;
