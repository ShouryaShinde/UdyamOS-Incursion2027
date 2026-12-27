import mongoose from "mongoose";

const saleItemSchema = new mongoose.Schema(
    {
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true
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
                message: "Unit price must be an integer number of paise"
            }
        }
    },
    { _id: false }
);

const saleSchema = new mongoose.Schema(
    {
        shopOwnerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        saleDate: {
            type: Date,
            default: Date.now
        },

        items: {
            type: [saleItemSchema],
            required: true,
            validate: {
                validator: (items) => items.length > 0,
                message: "Sale must include at least one item"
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

        idempotencyKey: {
            type: String,
            required: true,
            trim: true
        },

        createdAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: false
    }
);

saleSchema.index({ shopOwnerId: 1, idempotencyKey: 1 }, { unique: true });
saleSchema.index({ shopOwnerId: 1, saleDate: -1 });

const Sale = mongoose.model("Sale", saleSchema);

export default Sale;
