import mongoose from "mongoose";
import { z } from "zod";

export const objectIdSchema = z
    .string()
    .trim()
    .refine((val) => mongoose.Types.ObjectId.isValid(val), {
        message: "Invalid ObjectId"
    });

export const paiseSchema = z
    .number()
    .int("Amount must be an integer number of paise")
    .nonnegative("Amount must be non-negative")
    .refine(Number.isSafeInteger, {
        message: "Amount must be a safe integer in paise"
    });

export const queryBooleanSchema = z
    .enum(["true", "false"])
    .transform((val) => val === "true");

export const lineItemSchema = z.object({
    productName: z.string().trim().min(1, "Product name is required"),
    quantity: z.number().finite().min(0.01, "Quantity must be greater than 0"),
    unitPricePaise: paiseSchema
});

export const bankDetailsSchema = z.object({
    accountHolderName: z.string().trim().min(1, "Account holder name is required"),
    accountNumber: z.string().trim().min(4, "Account number is required"),
    ifscCode: z.string().trim().min(4, "IFSC code is required").toUpperCase(),
    bankName: z.string().trim().min(1, "Bank name is required"),
    upiId: z.string().trim().nullable().optional()
});
