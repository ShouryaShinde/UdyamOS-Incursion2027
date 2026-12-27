import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
    {
        shopOwnerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        productName: {
            type: String,
            required: true,
            trim: true
        },

        sku: {
            type: String,
            trim: true,
            default: null
        },

        category: {
            type: String,
            required: true,
            trim: true,
            default: "General"
        },

        unit: {
            type: String,
            required: true,
            trim: true,
            default: "units"
        },

        quantity: {
            type: Number,
            required: true,
            min: 0,
            default: 0
        },

        reorderLevel: {
            type: Number,
            required: true,
            min: 0,
            default: 0
        },

        unitPricePaise: {
            type: Number,
            required: true,
            min: 0,
            default: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Unit price must be an integer number of paise"
            }
        }
    },
    {
        timestamps: true
    }
);

productSchema.index({ shopOwnerId: 1, productName: 1 }, { unique: true });
productSchema.index(
    { shopOwnerId: 1, sku: 1 },
    {
        unique: true,
        partialFilterExpression: { sku: { $type: "string" } }
    }
);

const Product = mongoose.model("Product", productSchema);

export default Product;
