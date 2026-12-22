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
