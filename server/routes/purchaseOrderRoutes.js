import express from "express";
import { z } from "zod";
import {
    createPurchaseOrder,
    getPurchaseOrderById,
    listPurchaseOrders,
    updatePurchaseOrderStatus
} from "../controllers/purchaseOrderController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
    validateBody,
    validateObjectIds,
    validateQuery
} from "../middleware/validateMiddleware.js";
import { lineItemSchema, objectIdSchema } from "../utils/validators.js";

const router = express.Router();
router.use(requireAuth);

const poStatusEnum = z.enum([
    "pending",
    "confirmed",
    "partially_received",
    "completed",
    "cancelled"
]);

const createPOSchema = z.object({
    orderNumber: z.string().trim().min(1).optional(),
    supplierId: objectIdSchema,
    productList: z.array(lineItemSchema).min(1, "At least one order item is required"),
    taxRatePercent: z.number().finite().min(0).max(100).optional(),
    orderDate: z.string().datetime({ offset: true }).or(z.string().date()).optional(),
    expectedDeliveryDate: z.string().datetime({ offset: true }).or(z.string().date()).optional(),
    orderStatus: poStatusEnum.optional()
});

const updatePOStatusSchema = z.object({
    orderStatus: poStatusEnum
});

const listPOQuerySchema = z.object({
    supplierId: objectIdSchema.optional(),
    orderStatus: poStatusEnum.optional()
});

router.post("/", validateBody(createPOSchema), createPurchaseOrder);
router.get("/", validateQuery(listPOQuerySchema), listPurchaseOrders);
router.get("/:id", validateObjectIds("id"), getPurchaseOrderById);
router.patch(
    "/:id/status",
    validateObjectIds("id"),
    validateBody(updatePOStatusSchema),
    updatePurchaseOrderStatus
);

export default router;
