import express from "express";
import { z } from "zod";
import { askAssistantController } from "../controllers/assistantController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";

const router = express.Router();
router.use(requireAuth);

const askSchema = z.object({
    question: z.string().trim().min(1, "Please enter a question").max(500)
});

router.post("/ask", validateBody(askSchema), askAssistantController);

export default router;
