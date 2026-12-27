import express from "express";
import { z } from "zod";
import {
    createStockEntry,
    listProducts,
    listStockMovements
} from "../controllers/stockController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validateBody, validateQuery } from "../middleware/validateMiddleware.js";
import { objectIdSchema, paiseSchema, queryBooleanSchema } from "../utils/validators.js";

const router = express.Router();
router.use(requireAuth);

const listStockQuerySchema = z.object({
    search: z.string().trim().optional(),
    lowOnly: queryBooleanSchema.optional()
});

const listMovementsQuerySchema = z.object({
    productId: objectIdSchema.optional(),
    type: z.enum(["opening", "purchase", "sale", "adjustment"]).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional()
});

const stockEntrySchema = z
    .object({
        type: z.enum(["opening", "purchase", "adjustment"]),
        productId: objectIdSchema.optional(),
        newProduct: z
            .object({
                productName: z.string().trim().min(1, "Product name is required"),
                sku: z.string().trim().nullable().optional(),
                category: z.string().trim().optional(),
                unit: z.string().trim().optional(),
                reorderLevel: z.number().finite().min(0).optional(),
                unitPricePaise: paiseSchema.optional()
            })
            .optional(),
        quantity: z.number().finite(),
        unitPricePaise: paiseSchema.optional(),
        idempotencyKey: z.string().trim().min(1).max(160).optional()
    })
    .superRefine((data, ctx) => {
        if (!data.productId && !data.newProduct) {
            ctx.addIssue({
                code: "custom",
                path: ["productId"],
                message: "Select an existing product or enter a new product"
            });
        }
        if (data.type === "purchase" && data.quantity <= 0) {
            ctx.addIssue({
                code: "custom",
                path: ["quantity"],
                message: "Purchase quantity must be greater than 0"
            });
        }
        if (data.type === "opening" && data.quantity < 0) {
            ctx.addIssue({
                code: "custom",
                path: ["quantity"],
                message: "Opening quantity cannot be negative"
            });
        }
        if (data.type === "adjustment" && data.quantity === 0) {
            ctx.addIssue({
                code: "custom",
                path: ["quantity"],
                message: "Adjustment quantity cannot be zero"
            });
        }
    });

router.get("/", validateQuery(listStockQuerySchema), listProducts);
router.get("/movements", validateQuery(listMovementsQuerySchema), listStockMovements);
router.post("/entries", validateBody(stockEntrySchema), createStockEntry);

export default router;
