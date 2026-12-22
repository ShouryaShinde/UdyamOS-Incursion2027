import express from "express";
import { z } from "zod";
import { listAuditLogs } from "../controllers/auditController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validateQuery } from "../middleware/validateMiddleware.js";
import { objectIdSchema } from "../utils/validators.js";

const router = express.Router();
router.use(requireAuth);

const listAuditLogsQuerySchema = z.object({
    entityType: z.enum(["Invoice", "Payment", "Supplier", "PurchaseOrder"]).optional(),
    entityId: objectIdSchema.optional(),
    action: z
        .enum([
            "INVOICE_UPLOADED",
            "INVOICE_PROCESSED",
            "INVOICE_MATCHED",
            "INVOICE_MISMATCHED",
            "DUPLICATE_INVOICE_DETECTED",
            "BANK_DETAILS_CHANGED",
            "PAYMENT_FLAGGED",
            "PAYMENT_APPROVED",
            "PAYMENT_REJECTED",
            "PAYMENT_INITIATED",
            "PAYMENT_SUCCESS",
            "PAYMENT_FAILED"
        ])
        .optional(),
    severity: z.enum(["info", "warning", "critical"]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional()
});

router.get("/", validateQuery(listAuditLogsQuerySchema), listAuditLogs);

export default router;
