import WeeklyBudget from "../models/WeeklyBudget.js";
import { AppError } from "../utils/AppError.js";
import { getIstWeekBounds } from "../utils/weekBounds.js";

/**
 * Fetches the WeeklyBudget document for the IST week containing `referenceDate`.
 */
export const getWeekBudgetDoc = async (shopOwnerId, referenceDate = new Date(), session = null) => {
    const { weekStart, weekEnd } = getIstWeekBounds(referenceDate);
    const query = WeeklyBudget.findOne({ shopOwnerId, weekStart });
    if (session) {
        query.session(session);
    }
    const budget = await query;
    return { budget, weekStart, weekEnd };
};

/**
 * Non-mutating budget availability check for verification pre-checks.
 */
export const checkBudgetAvailability = async (
    shopOwnerId,
    requestedAmountPaise,
    referenceDate = new Date()
) => {
    const { budget, weekStart, weekEnd } = await getWeekBudgetDoc(shopOwnerId, referenceDate);

    if (!budget) {
        return {
            hasBudget: false,
            withinBudget: false,
            weekStart,
            weekEnd,
            budgetLimitPaise: 0,
            reservedAmountPaise: 0,
            spentAmountPaise: 0,
            availableAmountPaise: 0,
            shortfallPaise: requestedAmountPaise
        };
    }

    const availableAmountPaise =
        budget.budgetLimitPaise - budget.reservedAmountPaise - budget.spentAmountPaise;
    const withinBudget = requestedAmountPaise <= availableAmountPaise;

    return {
        hasBudget: true,
        withinBudget,
        weekStart: budget.weekStart,
        weekEnd: budget.weekEnd,
        budgetLimitPaise: budget.budgetLimitPaise,
        reservedAmountPaise: budget.reservedAmountPaise,
        spentAmountPaise: budget.spentAmountPaise,
        availableAmountPaise,
        shortfallPaise: withinBudget ? 0 : requestedAmountPaise - availableAmountPaise
    };
};

/**
 * Atomically reserves `amountPaise` from the current IST week's budget.
 * Succeeds only if `spentAmountPaise + reservedAmountPaise + amountPaise <= budgetLimitPaise`.
 */
export const reserveBudgetAtomic = async ({
    shopOwnerId,
    amountPaise,
    referenceDate = new Date(),
    session = null
}) => {
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 0) {
        throw new AppError(400, "Invalid reservation amount in paise");
    }

    const { weekStart } = getIstWeekBounds(referenceDate);

    const updated = await WeeklyBudget.findOneAndUpdate(
        {
            shopOwnerId,
            weekStart,
            $expr: {
                $lte: [
                    { $add: ["$spentAmountPaise", "$reservedAmountPaise", amountPaise] },
                    "$budgetLimitPaise"
                ]
            }
        },
        { $inc: { reservedAmountPaise: amountPaise } },
        { new: true, session }
    );

    if (!updated) {
        const existing = await WeeklyBudget.findOne({ shopOwnerId, weekStart }).session(session || null);
        if (!existing) {
            throw new AppError(
                400,
                "No weekly budget configured for the current week. Please set a weekly budget first."
            );
        }
        const available =
            existing.budgetLimitPaise - existing.reservedAmountPaise - existing.spentAmountPaise;
        throw new AppError(
            409,
            `Insufficient weekly budget to reserve ${amountPaise} paise (available: ${available} paise)`
        );
    }

    return updated;
};

/**
 * Atomically releases `amountPaise` from `reservedAmountPaise` (e.g., on rejection/cancellation/definitive failure).
 */
export const releaseBudgetAtomic = async ({
    shopOwnerId,
    amountPaise,
    referenceDate = new Date(),
    session = null
}) => {
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 0) {
        throw new AppError(400, "Invalid release amount in paise");
    }

    const { weekStart } = getIstWeekBounds(referenceDate);

    const updated = await WeeklyBudget.findOneAndUpdate(
        {
            shopOwnerId,
            weekStart,
            reservedAmountPaise: { $gte: amountPaise }
        },
        { $inc: { reservedAmountPaise: -amountPaise } },
        { new: true, session }
    );

    if (!updated) {
        throw new AppError(
            409,
            "Unable to release budget reservation: weekly budget not found or reserved amount is lower than requested release"
        );
    }

    return updated;
};

/**
 * Atomically moves `amountPaise` from `reservedAmountPaise` to `spentAmountPaise` on confirmed payment success.
 */
export const commitBudgetAtomic = async ({
    shopOwnerId,
    amountPaise,
    referenceDate = new Date(),
    session = null
}) => {
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 0) {
        throw new AppError(400, "Invalid commit amount in paise");
    }

    const { weekStart } = getIstWeekBounds(referenceDate);

    const updated = await WeeklyBudget.findOneAndUpdate(
        {
            shopOwnerId,
            weekStart,
            reservedAmountPaise: { $gte: amountPaise }
        },
        {
            $inc: {
                reservedAmountPaise: -amountPaise,
                spentAmountPaise: amountPaise
            }
        },
        { new: true, session }
    );

    if (!updated) {
        throw new AppError(
            409,
            "Unable to commit budget: weekly budget not found or reserved amount is insufficient"
        );
    }

    return updated;
};
