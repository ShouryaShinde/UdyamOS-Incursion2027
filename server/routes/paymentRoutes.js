import express from "express";
import { z } from "zod";
import {
    approvePayment,
    cancelPayment,
    executePayment,
    getPaymentById,
    getPaymentSlip,
    listPayments,
    reconcilePaymentAttempt,
    rejectPayment,
    sendPaymentSlip
} from "../controllers/paymentController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
    validateBody,
    validateObjectIds,
    validateQuery
} from "../middleware/validateMiddleware.js";
import { objectIdSchema } from "../utils/validators.js";

const router = express.Router();
router.use(requireAuth);

const listPaymentsQuerySchema = z.object({
    supplierId: objectIdSchema.optional(),
    approvalStatus: z.enum(["not_required", "pending", "approved", "rejected"]).optional(),
    paymentStatus: z
        .enum(["pending", "processing", "success", "failed", "cancelled", "unknown"])
        .optional()
});

const rejectPaymentSchema = z.object({
    reason: z.string().trim().nullable().optional()
});

const executePaymentSchema = z
    .object({
        idempotencyKey: z.string().trim().min(1).optional().nullable(),
        simulateOutcome: z.enum(["success", "failed", "unknown"]).optional(),
        failureReason: z.string().trim().optional().nullable()
    })
    .optional()
    .default({});

const reconcileAttemptSchema = z.object({
    resolvedStatus: z.enum(["success", "failed"]),
    failureReason: z.string().trim().optional().nullable()
});

router.get("/", validateQuery(listPaymentsQuerySchema), listPayments);
router.get("/:id", validateObjectIds("id"), getPaymentById);
router.get("/:id/slip", validateObjectIds("id"), getPaymentSlip);
router.post("/:id/approve", validateObjectIds("id"), approvePayment);
router.post(
    "/:id/reject",
    validateObjectIds("id"),
    validateBody(rejectPaymentSchema),
    rejectPayment
);
router.post("/:id/cancel", validateObjectIds("id"), cancelPayment);
router.post(
    "/:id/execute",
    validateObjectIds("id"),
    validateBody(executePaymentSchema),
    executePayment
);
router.post(
    "/:id/attempts/:attemptId/reconcile",
    validateObjectIds("id", "attemptId"),
    validateBody(reconcileAttemptSchema),
    reconcilePaymentAttempt
);
router.post("/:id/send-slip", validateObjectIds("id"), sendPaymentSlip);

export default router;
