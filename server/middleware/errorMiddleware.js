import { AppError } from "../utils/AppError.js";

export const notFoundHandler = (req, _res, next) => {
    next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler = (err, _req, res, _next) => {
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            success: false,
            message: err.message,
            ...(err.details ? { details: err.details } : {})
        });
    }

    if (err?.name === "ValidationError") {
        const details = Object.values(err.errors || {}).map((e) => ({
            path: e.path,
            message: e.message
        }));
        return res.status(400).json({
            success: false,
            message: "Database validation failed",
            details
        });
    }

    if (err?.name === "CastError") {
        return res.status(400).json({
            success: false,
            message: `Invalid value for ${err.path}`
        });
    }

    if (err?.code === 11000) {
        const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
        return res.status(409).json({
            success: false,
            message: `Duplicate record for: ${duplicateFields.join(", ") || "unique key"}`
        });
    }

    if (err?.name === "MulterError") {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({
                success: false,
                message: "Uploaded file is too large. Maximum allowed size is 10 MB."
            });
        }
        return res.status(400).json({
            success: false,
            message: err.message || "Invalid file upload."
        });
    }

    console.error("Unhandled Server Error:", err);
    return res.status(500).json({
        success: false,
        message: "Internal server error"
    });
};
