import mongoose from "mongoose";

const stockMovementSchema = new mongoose.Schema(
    {
        shopOwnerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true
        },

        type: {
            type: String,
            required: true,
            enum: ["opening", "purchase", "sale", "adjustment"]
        },

        quantity: {
            type: Number,
            required: true,
            validate: {
                validator: (val) => typeof val === "number" && Number.isFinite(val) && val !== 0,
                message: "Movement quantity must be a non-zero finite number"
            }
        },

        sourceId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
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

stockMovementSchema.index(
    { shopOwnerId: 1, idempotencyKey: 1 },
    { unique: true }
);
stockMovementSchema.index({ shopOwnerId: 1, productId: 1, createdAt: -1 });

const StockMovement = mongoose.model("StockMovement", stockMovementSchema);

export default StockMovement;
