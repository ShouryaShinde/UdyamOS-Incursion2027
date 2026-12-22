import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const signToken = (userId) => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new AppError(500, "Server authentication secret is not configured");
    }

    return jwt.sign({ userId }, secret, {
        expiresIn: process.env.JWT_EXPIRES_IN || "7d"
    });
};

const getCookieOptions = () => ({
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000
});

export const register = asyncHandler(async (req, res) => {
    const { name, email, password, shopname, businessName, phone, businessAddress } = req.body;
    const resolvedShopName = (shopname || businessName || "").trim();

    if (!resolvedShopName) {
        throw new AppError(400, "Shop or business name is required");
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
        throw new AppError(409, "An account with this email already exists");
    }

    const user = await User.create({
        name,
        email,
        password,
        shopname: resolvedShopName,
        phone: phone ?? null,
        businessAddress
    });

    const token = signToken(user._id);
    res.cookie("token", token, getCookieOptions());

    res.status(201).json({
        success: true,
        token,
        user: user.toJSON()
    });
});

export const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+password");
    if (!user || !(await user.comparePasswords(password))) {
        throw new AppError(401, "Invalid email or password");
    }

    if (user.isActive === false) {
        throw new AppError(403, "Account is deactivated");
    }

    const token = signToken(user._id);
    res.cookie("token", token, getCookieOptions());

    res.status(200).json({
        success: true,
        token,
        user: user.toJSON()
    });
});

export const logout = asyncHandler(async (_req, res) => {
    res.clearCookie("token", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production"
    });

    res.status(200).json({
        success: true,
        message: "Logged out successfully"
    });
});

export const getMe = asyncHandler(async (req, res) => {
    res.status(200).json({
        success: true,
        user: req.user
    });
});
