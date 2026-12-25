import express from "express";
import { z } from "zod";
import { getWeeklySales, listSales, recordSale } from "../controllers/salesController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validateBody, validateQuery } from "../middleware/validateMiddleware.js";
import { objectIdSchema, paiseSchema } from "../utils/validators.js";

const router = express.Router();
router.use(requireAuth);

const createSaleSchema = z.object({
    saleDate: z.string().datetime({ offset: true }).or(z.string().date()).optional(),
    idempotencyKey: z.string().trim().min(1).max(160).optional(),
    items: z
        .array(
            z.object({
                productId: objectIdSchema,
                quantity: z.number().finite().min(0.01, "Quantity must be greater than 0"),
                unitPricePaise: paiseSchema
            })
        )
        .min(1, "Add at least one item to record a sale")
});

const listSalesQuerySchema = z.object({
    limit: z.coerce.number().int().min(1).max(200).optional()
});

router.get("/weekly", getWeeklySales);
router.get("/", validateQuery(listSalesQuerySchema), listSales);
router.post("/", validateBody(createSaleSchema), recordSale);

export default router;
