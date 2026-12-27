import mongoose from "mongoose";
import { AppError } from "../utils/AppError.js";

const formatZodIssues = (issues) =>
    issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
    }));

/**
 * Validates `req.body` against a Zod schema and replaces `req.body` with parsed data.
 */
export const validateBody = (schema) => (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
        return next(
            new AppError(400, "Validation failed", formatZodIssues(result.error.issues))
        );
    }

    req.body = result.data;
    return next();
};

/**
 * Validates `req.query` against a Zod schema.
 */
export const validateQuery = (schema) => (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
        return next(
            new AppError(400, "Invalid query parameters", formatZodIssues(result.error.issues))
        );
    }

    req.validatedQuery = result.data;
    return next();
};

/**
 * Validates one or more route params as valid MongoDB ObjectIds.
 */
export const validateObjectIds = (...paramNames) => (req, _res, next) => {
    for (const paramName of paramNames) {
        const value = req.params[paramName];
        if (!value || !mongoose.Types.ObjectId.isValid(value)) {
            return next(new AppError(400, `Invalid identifier for '${paramName}'`));
        }
    }

    return next();
};
