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

/**
 * Recomputes subtotal, tax amount, and grand total in paise from line items and optional tax rate.
 */
export const computeTotalWithTaxPaise = ({
    items,
    taxRatePercent = 0,
    taxAmountPaise = null
}) => {
    const subtotalPaise = computeLineItemsTotalPaise(items);
    const parsedRate =
        taxRatePercent === null || taxRatePercent === undefined ? 0 : Number(taxRatePercent);

    if (!Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 100) {
        throw new Error("Tax rate percent must be between 0 and 100");
    }

    let resolvedRate = Number(parsedRate.toFixed(4));
    let resolvedTaxPaise;

    if (resolvedRate > 0) {
        const expectedTaxPaise = Math.round((subtotalPaise * resolvedRate) / 100);
        if (
            taxAmountPaise !== null &&
            taxAmountPaise !== undefined &&
            Number.isSafeInteger(taxAmountPaise) &&
            taxAmountPaise >= 0 &&
            Math.abs(taxAmountPaise - expectedTaxPaise) <= 100
        ) {
            resolvedTaxPaise = taxAmountPaise;
        } else {
            resolvedTaxPaise = expectedTaxPaise;
        }
    } else if (
        taxAmountPaise !== null &&
        taxAmountPaise !== undefined &&
        Number.isSafeInteger(taxAmountPaise) &&
        taxAmountPaise > 0
    ) {
        resolvedTaxPaise = taxAmountPaise;
        resolvedRate =
            subtotalPaise > 0
                ? Number(((resolvedTaxPaise / subtotalPaise) * 100).toFixed(2))
                : 0;
    } else {
        resolvedTaxPaise = 0;
    }

    const totalAmountPaise = subtotalPaise + resolvedTaxPaise;
    if (!Number.isSafeInteger(totalAmountPaise)) {
        throw new Error("Total amount exceeds safe integer range");
    }

    return {
        subtotalPaise,
        taxRatePercent: resolvedRate,
        taxAmountPaise: resolvedTaxPaise,
        totalAmountPaise
    };
};

