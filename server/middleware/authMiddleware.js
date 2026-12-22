import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * Extracts and verifies a JWT from cookie (`token`) or `Authorization: Bearer <token>`,
 * then attaches the active shop owner (`req.user`) to the request.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
    const authHeader = req.headers.authorization;
    const bearerToken =
        authHeader && authHeader.startsWith("Bearer ")
            ? authHeader.slice(7).trim()
            : null;
    const token = req.cookies?.token || bearerToken;

    if (!token) {
        throw new AppError(401, "Authentication required");
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new AppError(500, "Server authentication secret is not configured");
    }

    let decoded;
    try {
        decoded = jwt.verify(token, secret);
    } catch {
        throw new AppError(401, "Invalid or expired authentication token");
    }

    const user = await User.findById(decoded.userId).select("-password");
    if (!user || user.isActive === false) {
        throw new AppError(401, "Authenticated account not found or inactive");
    }

    req.user = user;
    next();
});
