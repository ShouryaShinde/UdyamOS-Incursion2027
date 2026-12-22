import express from "express";
import { z } from "zod";
import {
    approvePayment,
    cancelPayment,
    getPaymentById,
    listPayments,
    rejectPayment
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

router.get("/", validateQuery(listPaymentsQuerySchema), listPayments);
router.get("/:id", validateObjectIds("id"), getPaymentById);
router.post("/:id/approve", validateObjectIds("id"), approvePayment);
router.post(
    "/:id/reject",
    validateObjectIds("id"),
    validateBody(rejectPaymentSchema),
    rejectPayment
);
router.post("/:id/cancel", validateObjectIds("id"), cancelPayment);

export default router;
