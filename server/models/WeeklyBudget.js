import mongoose from "mongoose";

const weeklyBudgetSchema = new mongoose.Schema(
    {
        shopOwnerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        weekStart: {
            type: Date,
            required: true
        },

        weekEnd: {
            type: Date,
            required: true,
            validate: {
                validator: function (value) {
                    return !this.weekStart || value > this.weekStart;
                },
                message: "weekEnd must be after weekStart"
            }
        },

        budgetLimitPaise: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Budget limit must be an integer number of paise"
            }
        },

        reservedAmountPaise: {
            type: Number,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Reserved amount must be an integer number of paise"
            }
        },

        spentAmountPaise: {
            type: Number,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Spent amount must be an integer number of paise"
            }
        }
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true }
    }
);

weeklyBudgetSchema.virtual("availableAmountPaise").get(function () {
    return (
        this.budgetLimitPaise -
        this.reservedAmountPaise -
        this.spentAmountPaise
    );
});

weeklyBudgetSchema.index(
    { shopOwnerId: 1, weekStart: 1 },
    { unique: true }
);

const WeeklyBudget = mongoose.model("WeeklyBudget", weeklyBudgetSchema);

export default WeeklyBudget;
