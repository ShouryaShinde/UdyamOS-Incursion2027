
import mongoose from "mongoose";

const paymentAttemptSchema = new mongoose.Schema(
    {
        paymentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Payment",
            required: true
        },

        attemptNumber: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Attempt number must be an integer"
            }
        },

        amountPaise: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Amount must be an integer number of paise"
            }
        },

        status: {
            type: String,
            enum: [
                "initiated",
                "processing",
                "success",
                "failed",
                "unknown"
            ],
            default: "initiated"
        },

        transactionReference: {
            type: String,
            default: null
        },

        idempotencyKey: {
            type: String,
            required: true
        },

        failureReason: {
            type: String,
            default: null
        },

        initiatedAt: {
            type: Date,
            default: Date.now
        },

        completedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

paymentAttemptSchema.index(
    { paymentId: 1, attemptNumber: 1 },
    { unique: true }
);

paymentAttemptSchema.index(
    { idempotencyKey: 1 },
    { unique: true }
);

const PaymentAttempt = mongoose.model(
    "PaymentAttempt",
    paymentAttemptSchema
);

export default PaymentAttempt;
