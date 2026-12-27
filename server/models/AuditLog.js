
import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
    {
        shopOwnerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        actorType: {
            type: String,
            enum: ["user", "system", "agent"],
            required: true
        },

        actorId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
        },

        action: {
            type: String,
            required: true,
            enum: [
                "INVOICE_UPLOADED",
                "INVOICE_PROCESSED",
                "INVOICE_MATCHED",
                "INVOICE_MISMATCHED",
                "PURCHASE_ORDER_ACCEPTED_ON_THE_GO",
                "DUPLICATE_INVOICE_DETECTED",
                "BANK_DETAILS_CHANGED",
                "PAYMENT_FLAGGED",
                "PAYMENT_APPROVED",
                "PAYMENT_REJECTED",
                "PAYMENT_INITIATED",
                "PAYMENT_SUCCESS",
                "PAYMENT_FAILED",
                "SUPPLIER_UPDATED",
                "SUPPLIER_DELETED"
            ]
        },

        entityType: {
            type: String,
            enum: [
                "Invoice",
                "Payment",
                "Supplier",
                "PurchaseOrder"
            ],
            required: true
        },

        entityId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        description: {
            type: String,
            required: true
        },

        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },

        severity: {
            type: String,
            enum: ["info", "warning", "critical"],
            default: "info"
        }
    },
    {
        timestamps: true
    }
);

auditLogSchema.index({ shopOwnerId: 1, createdAt: -1 });
auditLogSchema.index({ shopOwnerId: 1, entityType: 1, entityId: 1, createdAt: -1 });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;
