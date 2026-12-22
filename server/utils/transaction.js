import mongoose from "mongoose";

const isStandaloneTransactionError = (err) => {
    const msg = err?.message || "";
    return (
        err?.code === 20 ||
        err?.codeName === "IllegalOperation" ||
        msg.includes("Transaction numbers are only allowed on a replica set") ||
        msg.includes("Sessions are not supported")
    );
};

/**
 * Executes `work(session)` inside a MongoDB transaction when supported (e.g., Atlas),
 * falling back to `work(null)` on standalone MongoDB instances while keeping atomic
 * single-document conditional updates intact.
 */
export const runWithOptionalTransaction = async (work) => {
    const session = await mongoose.startSession();
    try {
        let result;
        await session.withTransaction(async () => {
            result = await work(session);
        });
        return result;
    } catch (err) {
        if (isStandaloneTransactionError(err)) {
            return work(null);
        }
        throw err;
    } finally {
        await session.endSession();
    }
};
