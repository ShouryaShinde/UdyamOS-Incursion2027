export const rupeesToPaise = (rupees) => {
    if (
        !Number.isFinite(rupees) ||
        rupees < 0 ||
        !Number.isSafeInteger(Math.round(rupees * 100))
    ) {
        throw new Error("Invalid monetary amount");
    }

    return Math.round(rupees * 100);
};

export const paiseToRupees = (paise) => {
    if (!Number.isSafeInteger(paise) || paise < 0) {
        throw new Error("Invalid paise amount");
    }

    return paise / 100;
};

/**
 * Recomputes total paise from line items (`quantity * unitPricePaise`) on the server.
 */
export const computeLineItemsTotalPaise = (items) => {
    if (!Array.isArray(items) || items.length === 0) {
        throw new Error("Line items must be a non-empty array");
    }

    let totalPaise = 0;

    for (const item of items) {
        if (
            typeof item?.quantity !== "number" ||
            !Number.isFinite(item.quantity) ||
            item.quantity <= 0
        ) {
            throw new Error("Each item must have a positive finite quantity");
        }

        if (!Number.isSafeInteger(item?.unitPricePaise) || item.unitPricePaise < 0) {
            throw new Error("Each item unitPricePaise must be a non-negative safe integer");
        }

        const lineTotal = Math.round(item.quantity * item.unitPricePaise);
        if (!Number.isSafeInteger(lineTotal)) {
            throw new Error("Line item total exceeds safe integer range");
        }

        totalPaise += lineTotal;
        if (!Number.isSafeInteger(totalPaise)) {
            throw new Error("Total amount exceeds safe integer range");
        }
    }

    return totalPaise;
};

