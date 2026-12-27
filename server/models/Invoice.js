import mongoose from "mongoose";

const itemsSchema = new mongoose.Schema(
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

const invoiceSchema = new mongoose.Schema(
    {
        invoiceNumber: {
            type: String,
            required: true,
            trim: true
        },

        supplierId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Supplier",
            required: true
        },

        purchaseOrderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PurchaseOrder",
            default: null
        },

        invoiceImageUrl: {
            type: String,
            trim: true,
            default: null
        },

        fileHash: {
            type: String,
            trim: true,
            default: null
        },

        invoiceDate: {
            type: Date,
            required: true
        },

        dueDate: {
            type: Date,
            required: true,
            validate: {
                validator: function (value) {
                    return !this.invoiceDate || value >= this.invoiceDate;
                },
                message: "Due date cannot be earlier than invoice date"
            }
        },
        
        items: {
            type: [itemsSchema],
            required: true,
            validate: {
                validator: items => items.length > 0,
                message: "Invoice must contain at least one item"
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

        extractedData: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },

        matchStatus: {
            type: String,
            enum: ["pending", "matched", "partially_matched", "mismatched", "unmatched"],
            default: "pending"
        },

        paymentStatus: {
            type: String,
            enum: ["unpaid", "pending_approval", "approved", "processing", "paid", "rejected", "failed"],
            default: "unpaid"
        },

        stockConfirmedAt: {
            type: Date,
            default: null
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

invoiceSchema.index(
    {shopOwnerId: 1, supplierId: 1, invoiceNumber: 1},
    {unique: true}
);

invoiceSchema.index({ shopOwnerId: 1, fileHash: 1 });
invoiceSchema.index({ shopOwnerId: 1, createdAt: -1 });

const Invoice = mongoose.model("Invoice", invoiceSchema) ;

export default Invoice ;
