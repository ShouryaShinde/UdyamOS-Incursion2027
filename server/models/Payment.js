
import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
    {
        invoiceId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Invoice",
            required: true
        },

        supplierId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Supplier",
            required: true
        },

        shopOwnerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        amount: {
            type: Number,
            required: true,
            min: 0
        },

        currency: {
            type: String,
            default: "INR"
        },

        // Snapshot of the payee details used for this payment
        payeeDetails: {
            accountHolderName: {
                type: String,
                required: true
            },

            accountNumber: {
                type: String,
                required: true
            },

            ifscCode: {
                type: String,
                required: true
            },

            bankName: {
                type: String,
                required: true
            },

            upiId: {
                type: String,
                default: null
            }
        },

        approvalStatus: {
            type: String,
            enum: [
                "not_required",
                "pending",
                "approved",
                "rejected"
            ],
            default: "pending"
        },

        paymentStatus: {
            type: String,
            enum: [
                "pending",
                "processing",
                "success",
                "failed",
                "cancelled"
            ],
            default: "pending"
        },

        paymentMode: {
            type: String,
            enum: ["mock", "upi", "bank_transfer"],
            default: "mock"
        },

        transactionReference: {
            type: String,
            default: null
        },

        failureReason: {
            type: String,
            default: null
        },

        approvedAt: {
            type: Date,
            default: null
        },

        paidAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Prevent multiple payment records for the same invoice
paymentSchema.index(
    { shopOwnerId: 1, invoiceId: 1 },
    { unique: true }
);

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
