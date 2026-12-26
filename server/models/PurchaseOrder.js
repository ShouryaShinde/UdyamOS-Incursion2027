
import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
    {
        productName: {
            type: String,
            required: true,
            trim: true
        },

        quantity: {
            type: Number,
            required: true,
            min: 0.01
        },

        unitPricePaise: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Price must be an integer number of paise"
            }
        }
    },
    { _id: false }
);

const purchaseOrderSchema = new mongoose.Schema(
    {
        orderNumber: {
            type: String,
            required: true,
            trim: true
        },

        supplierId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Supplier",
            required: true
        },

        productList: {
            type: [orderItemSchema],
            required: true,
            validate: {
                validator: items => items.length > 0,
                message: "Purchase order must contain at least one item"
            }
        },

        subtotalPaise: {
            type: Number,
            min: 0,
            validate: {
                validator: (v) => v === undefined || v === null || Number.isSafeInteger(v),
                message: "Subtotal must be an integer number of paise"
            }
        },

        taxRatePercent: {
            type: Number,
            min: 0,
            max: 100,
            default: 0
        },

        taxAmountPaise: {
            type: Number,
            min: 0,
            default: 0,
            validate: {
                validator: (v) => v === undefined || v === null || Number.isSafeInteger(v),
                message: "Tax amount must be an integer number of paise"
            }
        },

        totalAmountPaise: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Total amount must be an integer number of paise"
            }
        },

        orderDate: {
            type: Date,
            default: Date.now
        },

        expectedDeliveryDate: {
            type: Date
        },

        orderStatus: {
            type: String,
            enum: [
                "pending",
                "confirmed",
                "partially_received",
                "completed",
                "cancelled"
            ],
            default: "pending"
        },

        shopOwnerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

purchaseOrderSchema.index(
    { shopOwnerId: 1, orderNumber: 1 },
    { unique: true }
);

purchaseOrderSchema.index({ shopOwnerId: 1, supplierId: 1, orderDate: -1 });

const PurchaseOrder = mongoose.model(
    "PurchaseOrder",
    purchaseOrderSchema
);

export default PurchaseOrder;
