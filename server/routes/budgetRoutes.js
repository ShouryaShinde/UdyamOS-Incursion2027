import express from "express";
import { z } from "zod";
import {
    getCurrentBudget,
    listBudgets,
    upsertCurrentBudget
} from "../controllers/budgetController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import { paiseSchema } from "../utils/validators.js";

const router = express.Router();
router.use(requireAuth);

const upsertBudgetSchema = z.object({
    budgetLimitPaise: paiseSchema
});

router.put("/current", validateBody(upsertBudgetSchema), upsertCurrentBudget);
router.get("/current", getCurrentBudget);
router.get("/", listBudgets);

export default router;
