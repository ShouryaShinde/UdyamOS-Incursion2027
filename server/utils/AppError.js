/**
 * Operational HTTP error with status code and optional structured details.
 */
export class AppError extends Error {
    constructor(statusCode, message, details = null) {
        super(message);
        this.name = "AppError";
        this.statusCode = statusCode;
        this.details = details;
        this.isOperational = true;
    }
}
