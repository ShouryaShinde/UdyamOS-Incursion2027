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

const normalizePhone = (rawPhone) => {
    if (!rawPhone || typeof rawPhone !== "string") return null;
    const digits = rawPhone.replace(/[\s+-]/g, "");
    if (!digits) return null;
    if (digits.length === 12 && digits.startsWith("91")) {
        return digits.slice(2);
    }
    return digits;
};

const normalizePayerBankDetails = (raw, existing = null) => {
    if (!raw || typeof raw !== "object") return existing || undefined;
    const incomingAccount =
        typeof raw.accountNumber === "string" ? raw.accountNumber.trim() : null;
    const isMaskedPlaceholder = incomingAccount && /^[X*]+.{0,4}$/.test(incomingAccount);

    return {
        accountHolderName:
            raw.accountHolderName !== undefined
                ? raw.accountHolderName?.trim() || null
                : existing?.accountHolderName ?? null,
        accountNumber:
            incomingAccount && !isMaskedPlaceholder
                ? incomingAccount
                : incomingAccount === ""
                ? null
                : existing?.accountNumber ?? null,
        ifscCode:
            raw.ifscCode !== undefined
                ? raw.ifscCode?.trim().toUpperCase() || null
                : existing?.ifscCode ?? null,
        bankName:
            raw.bankName !== undefined
                ? raw.bankName?.trim() || null
                : existing?.bankName ?? null,
        upiId:
            raw.upiId !== undefined
                ? raw.upiId?.trim() || null
                : existing?.upiId ?? null
    };
};

export const register = asyncHandler(async (req, res) => {
    const {
        name,
        email,
        password,
        shopname,
        businessName,
        phone,
        businessAddress,
        payerBankDetails
    } = req.body;
    const resolvedShopName = (shopname || businessName || "").trim();
    const normalizedEmail = email.toLowerCase().trim();
    const normalizedPhone = normalizePhone(phone);

    if (!resolvedShopName) {
        throw new AppError(400, "Shop or business name is required");
    }

    const existingByEmail = await User.findOne({ email: normalizedEmail });
    if (existingByEmail) {
        throw new AppError(409, "An account with this email already exists", [
            { path: "email", message: "An account with this email already exists" }
        ]);
    }

    if (normalizedPhone) {
        const existingByPhone = await User.findOne({ phone: normalizedPhone });
        if (existingByPhone) {
            throw new AppError(409, "An account with this mobile number already exists", [
                { path: "phone", message: "An account with this mobile number already exists" }
            ]);
        }
    }

    const user = await User.create({
        name,
        email: normalizedEmail,
        password,
        shopname: resolvedShopName,
        phone: normalizedPhone,
        businessAddress,
        ...(payerBankDetails ? { payerBankDetails: normalizePayerBankDetails(payerBankDetails) } : {})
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
    const { email, phone, password } = req.body;

    let user = null;
    if (email) {
        user = await User.findOne({ email: email.toLowerCase().trim() }).select("+password");
    } else if (phone) {
        const normalizedPhone = normalizePhone(phone);
        const candidates = [phone.trim(), normalizedPhone].filter(Boolean);
        user = await User.findOne({ phone: { $in: candidates } }).select("+password");
    }

    if (!user || !(await user.comparePasswords(password))) {
        throw new AppError(401, "Invalid email/mobile or password");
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
        user: req.user.toJSON ? req.user.toJSON() : req.user
    });
});

export const updateMe = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id);
    if (!user) {
        throw new AppError(404, "User not found");
    }

    const { name, shopname, businessName, phone, businessAddress, payerBankDetails } = req.body;

    if (name !== undefined) user.name = name;
    const resolvedShop = (shopname || businessName || "").trim();
    if (resolvedShop) user.shopname = resolvedShop;

    if (phone !== undefined) {
        const normalizedPhone = normalizePhone(phone);
        if (normalizedPhone) {
            const conflict = await User.findOne({
                _id: { $ne: user._id },
                phone: normalizedPhone
            });
            if (conflict) {
                throw new AppError(409, "An account with this mobile number already exists", [
                    { path: "phone", message: "An account with this mobile number already exists" }
                ]);
            }
        }
        user.phone = normalizedPhone;
    }

    if (businessAddress !== undefined) {
        user.businessAddress = {
            ...(user.businessAddress?.toObject?.() || user.businessAddress || {}),
            ...businessAddress
        };
    }

    if (payerBankDetails !== undefined) {
        user.payerBankDetails = normalizePayerBankDetails(payerBankDetails, user.payerBankDetails);
    }

    await user.save();

    res.status(200).json({
        success: true,
        user: user.toJSON()
    });
});
