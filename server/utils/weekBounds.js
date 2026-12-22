const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Computes Monday 00:00:00.000 IST to Sunday 23:59:59.999 IST bounds (as UTC Dates)
 * for the week containing `referenceDate`. Uses explicit Asia/Kolkata (+05:30) offset
 * rather than the host machine's local timezone.
 */
export const getIstWeekBounds = (referenceDate = new Date()) => {
    const date = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
    if (Number.isNaN(date.getTime())) {
        throw new Error("Invalid reference date for week bounds");
    }

    // Shift into IST clock space so UTC getters yield IST calendar fields
    const istShifted = new Date(date.getTime() + IST_OFFSET_MS);
    const dayOfWeek = istShifted.getUTCDay(); // 0 = Sun, 1 = Mon, ...
    const daysSinceMonday = (dayOfWeek + 6) % 7;

    const istMondayMidnightMs =
        Date.UTC(
            istShifted.getUTCFullYear(),
            istShifted.getUTCMonth(),
            istShifted.getUTCDate() - daysSinceMonday,
            0,
            0,
            0,
            0
        );

    const weekStart = new Date(istMondayMidnightMs - IST_OFFSET_MS);
    const weekEnd = new Date(weekStart.getTime() + 7 * DAY_MS - 1);

    return { weekStart, weekEnd };
};
