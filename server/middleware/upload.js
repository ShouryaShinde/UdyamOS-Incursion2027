
import path from "path";
import multer from "multer";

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

const storage = multer.memoryStorage();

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
