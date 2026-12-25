import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import multer from "multer";
import { AppError } from "../utils/AppError.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPLOAD_DIR = path.resolve(__dirname, "..", "uploads");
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

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function sanitizeFilename(originalname = "invoice") {
    const rawExt = path.extname(originalname).toLowerCase();
    const baseName = path.basename(originalname, rawExt);
    const cleanedBase = baseName
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60) || "invoice";
    return { cleanedBase, rawExt };
}

const storage = multer.diskStorage({
    destination(_req, _file, cb) {
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });
        cb(null, UPLOAD_DIR);
    },
    filename(_req, file, cb) {
        const { cleanedBase, rawExt } = sanitizeFilename(file.originalname || "invoice");
        const safeExt = ALLOWED_EXTENSIONS.has(rawExt)
            ? rawExt
            : MIME_TO_EXT[file.mimetype] || ".png";
        const uniqueSuffix = Math.floor(Math.random() * 1e6)
            .toString()
            .padStart(6, "0");
        cb(null, `${Date.now()}-${uniqueSuffix}-${cleanedBase}${safeExt}`);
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

export { MAX_FILE_SIZE_BYTES, UPLOAD_DIR };
export default upload;
