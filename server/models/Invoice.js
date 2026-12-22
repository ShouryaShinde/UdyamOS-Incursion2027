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

        price: {
            type: Number,
            required: true,
            min: 0
        }
    },
    { _id: false }
);

const invoiceSchema = new mongoose.Schema(
    {
        invoiceNumber: {
            type: String,
            required: true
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

        invoiceDate: {
            type: Date,
            required: true
        },

        dueDate: {
            type: Date,
            required: true
        },
        
        items: {
            type: [itemsSchema],
            required: true,
            validate: {
                validator: items => items.length > 0,
                message: "Invoice order must contain at least one item"
            }
        },

        totalAmount: {
            type: Number,
            required: true,
            min: 0
        },

        extractedData: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },

        matchSatus: {
            type: String,
            enum: ["pending", "matched", "partially_matched", "mismatched", "unmatched"],
            default: "pending"
        },

        paymentStatus: {
            type: String,
            enum: ["unpaid", "pending_approval", "approved", "processing", "paid", "rejected"],
            default: "unpaid"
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

const Invoice = mongoose.model("Invoice", invoiceSchema) ;

export default Invoice ;
