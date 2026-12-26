import express from "express";
import { z } from "zod";
import {
    createSupplier,
    deleteSupplier,
    getSupplierById,
    listSuppliers,
    proposeBankDetailsChange,
    reviewBankDetailsChange,
    updateSupplier
} from "../controllers/supplierController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
    validateBody,
    validateObjectIds,
    validateQuery
} from "../middleware/validateMiddleware.js";
import { bankDetailsSchema, queryBooleanSchema } from "../utils/validators.js";

const router = express.Router();
router.use(requireAuth);

const addressSchema = z.object({
    street: z.string().trim().optional(),
    city: z.string().trim().optional(),
    state: z.string().trim().optional(),
    pincode: z.string().trim().optional()
});

const createSupplierSchema = z.object({
    name: z.string().trim().min(1, "Supplier name is required"),
    email: z.string().trim().email("Valid supplier email is required").toLowerCase(),
    phone: z
        .string()
        .trim()
        .regex(/^[0-9]{10}$/, "Phone must be a 10-digit number")
        .optional(),
    bankDetails: bankDetailsSchema,
    address: addressSchema.optional(),
    gstin: z.string().trim().toUpperCase().optional(),
    markVerified: z.boolean().optional(),
    verificationReason: z.string().trim().optional()
});

const updateSupplierSchema = z.object({
    name: z.string().trim().min(1, "Supplier name cannot be empty").optional(),
    email: z.string().trim().email("Valid supplier email is required").toLowerCase().optional(),
    phone: z
        .string()
        .trim()
        .regex(/^[0-9]{10}$/, "Phone must be a 10-digit number")
        .or(z.literal(""))
        .nullable()
        .optional(),
    address: addressSchema.optional(),
    gstin: z.string().trim().toUpperCase().or(z.literal("")).nullable().optional(),
    isActive: z.boolean().optional()
});

const proposeBankChangeSchema = bankDetailsSchema.extend({
    reason: z.string().trim().optional()
});

const reviewBankChangeSchema = z.object({
    decision: z.enum(["verified", "rejected"]),
    reason: z.string().trim().optional()
});

const listSuppliersQuerySchema = z.object({
    isActive: queryBooleanSchema.optional(),
    isVerified: queryBooleanSchema.optional()
});

router.post("/", validateBody(createSupplierSchema), createSupplier);
router.get("/", validateQuery(listSuppliersQuerySchema), listSuppliers);
router.get("/:id", validateObjectIds("id"), getSupplierById);
router.patch("/:id", validateObjectIds("id"), validateBody(updateSupplierSchema), updateSupplier);
router.delete("/:id", validateObjectIds("id"), deleteSupplier);
router.post(
    "/:id/bank-details",
    validateObjectIds("id"),
    validateBody(proposeBankChangeSchema),
    proposeBankDetailsChange
);
router.patch(
    "/:id/bank-details/:historyId/review",
    validateObjectIds("id", "historyId"),
    validateBody(reviewBankChangeSchema),
    reviewBankDetailsChange
);

export default router;
