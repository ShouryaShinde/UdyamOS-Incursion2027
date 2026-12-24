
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

        amountPaise: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Amount must be an integer number of paise"
            }
        },

        currency: {
            type: String,
            default: "INR",
            enum: ["INR"]
        },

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

        payerDetails: {
            shopName: {
                type: String,
                default: null
            },

            accountHolderName: {
                type: String,
                default: null
            },

            accountNumber: {
                type: String,
                default: null
            },

            ifscCode: {
                type: String,
                default: null
            },

            bankName: {
                type: String,
                default: null
            },

            upiId: {
                type: String,
                default: null
            }
        },

        bankDetailsVersion: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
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
                "cancelled",
                "unknown"
            ],
            default: "pending"
        },

        paymentMode: {
            type: String,
            enum: ["mock"],
            default: "mock"
        },

        approvedAt: {
            type: Date,
            default: null
        },

        paidAt: {
            type: Date,
            default: null
        },

        slipEmail: {
            status: {
                type: String,
                enum: ["not_sent", "sent", "failed"],
                default: "not_sent"
            },
            recipient: {
                type: String,
                default: null
            },
            sentAt: {
                type: Date,
                default: null
            },
            messageId: {
                type: String,
                default: null
            },
            previewUrl: {
                type: String,
                default: null
            },
            transportMode: {
                type: String,
                default: null
            },
            error: {
                type: String,
                default: null
            }
        }
    },
    {
        timestamps: true
    }
);

paymentSchema.index(
    { shopOwnerId: 1, invoiceId: 1 },
    { unique: true }
);

paymentSchema.index({ shopOwnerId: 1, paymentStatus: 1, createdAt: -1 });

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
