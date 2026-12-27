import express from "express";
import { z } from "zod";
import {
    confirmInvoiceStock,
    createInvoice,
    decideInvoice,
    getInvoiceById,
    getInvoiceImageUrl,
    listInvoices,
    uploadInvoiceFile,
    verifyInvoice
} from "../controllers/invoiceController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { handleInvoiceUpload } from "../middleware/upload.js";
import {
    validateBody,
    validateObjectIds,
    validateQuery
} from "../middleware/validateMiddleware.js";
import { lineItemSchema, objectIdSchema, paiseSchema } from "../utils/validators.js";

const router = express.Router();
router.use(requireAuth);

const matchStatusEnum = z.enum([
    "pending",
    "matched",
    "partially_matched",
    "mismatched",
    "unmatched"
]);

const invoicePaymentStatusEnum = z.enum([
    "unpaid",
    "pending_approval",
    "approved",
    "processing",
    "paid",
    "rejected",
    "failed"
]);

const extractedBankDetailsSchema = z
    .object({
        accountHolderName: z.string().trim().optional(),
        accountNumber: z.string().trim().optional(),
        ifscCode: z.string().trim().toUpperCase().optional(),
        bankName: z.string().trim().optional(),
        upiId: z.string().trim().nullable().optional()
    })
    .optional()
    .nullable();

const createInvoiceSchema = z.object({
    invoiceNumber: z.string().trim().optional().nullable(),
    supplierId: objectIdSchema,
    purchaseOrderId: objectIdSchema.nullable().optional(),
    invoiceImageUrl: z.string().trim().nullable().optional(),
    fileHash: z.string().trim().nullable().optional(),
    invoiceDate: z.string().datetime({ offset: true }).or(z.string().date()),
    dueDate: z.string().datetime({ offset: true }).or(z.string().date()),
    items: z.array(lineItemSchema).min(1, "Invoice must contain at least one item"),
    taxRatePercent: z.number().finite().min(0).max(100).optional(),
    taxAmountPaise: paiseSchema.nullable().optional(),
    claimedTotalPaise: paiseSchema.nullable().optional(),
    extractedData: z.record(z.string(), z.unknown()).nullable().optional(),
    extractedBankDetails: extractedBankDetailsSchema,
    autoApproveIfValid: z.boolean().optional(),
    acceptPurchaseOnTheGo: z.boolean().optional()
});

const verifyInvoiceSchema = z.object({
    extractedBankDetails: extractedBankDetailsSchema
});

const decideInvoiceSchema = z.object({
    decision: z.enum(["approve", "reject"]),
    confirmOverride: z.boolean().optional(),
    reason: z.string().trim().nullable().optional()
});

const confirmStockSchema = z.object({
    items: z
        .array(
            z.object({
                productId: objectIdSchema.optional(),
                newProduct: z
                    .object({
                        productName: z.string().trim().min(1),
                        sku: z.string().trim().nullable().optional(),
                        category: z.string().trim().optional(),
                        unit: z.string().trim().optional(),
                        reorderLevel: z.number().finite().min(0).optional()
                    })
                    .optional(),
                quantity: z.number().finite().min(0.01, "Quantity must be greater than 0"),
                unitPricePaise: paiseSchema.optional()
            })
        )
        .min(1, "Confirm at least one product item")
});

const listInvoicesQuerySchema = z.object({
    supplierId: objectIdSchema.optional(),
    matchStatus: matchStatusEnum.optional(),
    paymentStatus: invoicePaymentStatusEnum.optional()
});

router.post("/upload", handleInvoiceUpload, uploadInvoiceFile);
router.post("/", validateBody(createInvoiceSchema), createInvoice);
router.get("/", validateQuery(listInvoicesQuerySchema), listInvoices);
router.get("/:id", validateObjectIds("id"), getInvoiceById);
router.get("/:id/image-url", validateObjectIds("id"), getInvoiceImageUrl);
router.post(
    "/:id/verify",
    validateObjectIds("id"),
    validateBody(verifyInvoiceSchema),
    verifyInvoice
);
router.post(
    "/:id/decision",
    validateObjectIds("id"),
    validateBody(decideInvoiceSchema),
    decideInvoice
);
router.post(
    "/:id/confirm-stock",
    validateObjectIds("id"),
    validateBody(confirmStockSchema),
    confirmInvoiceStock
);

export default router;
