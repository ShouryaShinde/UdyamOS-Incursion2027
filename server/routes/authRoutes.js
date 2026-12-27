import express from "express";
import { z } from "zod";
import { getMe, login, logout, register, updateMe } from "../controllers/authController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";

const router = express.Router();

const payerBankDetailsSchema = z
    .object({
        accountHolderName: z.string().trim().optional().nullable(),
        accountNumber: z.string().trim().optional().nullable(),
        ifscCode: z.string().trim().toUpperCase().optional().nullable(),
        bankName: z.string().trim().optional().nullable(),
        upiId: z.string().trim().optional().nullable()
    })
    .optional();

const addressSchema = z
    .object({
        street: z.string().trim().optional(),
        city: z.string().trim().optional(),
        state: z.string().trim().optional(),
        pincode: z.string().trim().optional()
    })
    .optional();

const registerSchema = z.object({
    name: z.string().trim().min(1, "Name is required"),
    email: z.string().trim().email("Valid email is required").toLowerCase(),
    password: z.string().min(8, "Password must be at least 8 characters"),
    shopname: z.string().trim().min(1).optional(),
    businessName: z.string().trim().min(1).optional(),
    phone: z.string().trim().optional(),
    businessAddress: addressSchema,
    payerBankDetails: payerBankDetailsSchema
});

const updateProfileSchema = z.object({
    name: z.string().trim().min(1, "Name is required").optional(),
    shopname: z.string().trim().min(1).optional(),
    businessName: z.string().trim().min(1).optional(),
    phone: z.string().trim().optional().nullable(),
    businessAddress: addressSchema,
    payerBankDetails: payerBankDetailsSchema
});

const loginSchema = z
    .object({
        email: z.string().trim().email("Valid email is required").toLowerCase().optional(),
        phone: z.string().trim().min(10, "Valid mobile number is required").optional(),
        password: z.string().min(1, "Password is required")
    })
    .refine((data) => Boolean(data.email || data.phone), {
        message: "Email or mobile number is required",
        path: ["email"]
    });

router.post("/register", validateBody(registerSchema), register);
router.post("/login", validateBody(loginSchema), login);
router.post("/logout", logout);
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, validateBody(updateProfileSchema), updateMe);

export default router;
