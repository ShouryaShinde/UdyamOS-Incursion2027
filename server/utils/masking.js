/**
 * Masks a bank account number, exposing at most the last 4 characters.
 */
export const maskAccountNumber = (accountNumber) => {
    if (!accountNumber || typeof accountNumber !== "string") {
        return null;
    }

    const trimmed = accountNumber.trim();
    if (trimmed.length <= 4) {
        return "*".repeat(trimmed.length);
    }

    return `${"X".repeat(trimmed.length - 4)}${trimmed.slice(-4)}`;
};

/**
 * Returns a plain supplier object with bank account numbers masked for API responses.
 */
export const sanitizeSupplier = (supplierDoc) => {
    if (!supplierDoc) return null;
    const obj = typeof supplierDoc.toObject === "function"
        ? supplierDoc.toObject()
        : { ...supplierDoc };

    if (obj.bankDetails?.accountNumber) {
        obj.bankDetails = {
            ...obj.bankDetails,
            accountNumber: maskAccountNumber(obj.bankDetails.accountNumber)
        };
    }

    if (Array.isArray(obj.bankDetailsHistory)) {
        obj.bankDetailsHistory = obj.bankDetailsHistory.map((entry) => ({
            ...entry,
            accountNumber: maskAccountNumber(entry.accountNumber)
        }));
    }

    return obj;
};

/**
 * Returns a plain payment object with payeeDetails and payerDetails accountNumbers masked.
 */
export const sanitizePayment = (paymentDoc) => {
    if (!paymentDoc) return null;
    const obj = typeof paymentDoc.toObject === "function"
        ? paymentDoc.toObject()
        : { ...paymentDoc };

    if (obj.payeeDetails?.accountNumber) {
        obj.payeeDetails = {
            ...obj.payeeDetails,
            accountNumber: maskAccountNumber(obj.payeeDetails.accountNumber)
        };
    }

    if (obj.payerDetails?.accountNumber) {
        obj.payerDetails = {
            ...obj.payerDetails,
            accountNumber: maskAccountNumber(obj.payerDetails.accountNumber)
        };
    }

    return obj;
};
