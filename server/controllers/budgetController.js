import WeeklyBudget from "../models/WeeklyBudget.js";
import { getWeekBudgetDoc } from "../services/budgetService.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getIstWeekBounds } from "../utils/weekBounds.js";

export const upsertCurrentBudget = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { budgetLimitPaise } = req.body;
    const { weekStart, weekEnd } = getIstWeekBounds(new Date());

    const existing = await WeeklyBudget.findOne({ shopOwnerId, weekStart });

    if (existing) {
        const committed = existing.reservedAmountPaise + existing.spentAmountPaise;
        if (budgetLimitPaise < committed) {
            throw new AppError(
                409,
                `Budget limit (${budgetLimitPaise} paise) cannot be lower than already reserved + spent amount (${committed} paise)`
            );
        }

        existing.budgetLimitPaise = budgetLimitPaise;
        await existing.save();

        return res.status(200).json({
            success: true,
            budget: existing
        });
    }

    const budget = await WeeklyBudget.create({
        shopOwnerId,
        weekStart,
        weekEnd,
        budgetLimitPaise
    });

    res.status(201).json({
        success: true,
        budget
    });
});

export const getCurrentBudget = asyncHandler(async (req, res) => {
    const { budget, weekStart, weekEnd } = await getWeekBudgetDoc(req.user._id, new Date());

    if (!budget) {
        return res.status(200).json({
            success: true,
            configured: false,
            weekStart,
            weekEnd,
            budget: null
        });
    }

    res.status(200).json({
        success: true,
        configured: true,
        budget
    });
});

export const listBudgets = asyncHandler(async (req, res) => {
    const budgets = await WeeklyBudget.find({ shopOwnerId: req.user._id }).sort({
        weekStart: -1
    });

    res.status(200).json({
        success: true,
        count: budgets.length,
        budgets
    });
});
