import mongoose from "mongoose";


const bankDetailsHistorySchema = new mongoose.Schema(
    {
        accountHolderName: {
            type: String,
            required: true,
            trim: true
        },

        accountNumber: {
            type: String,
            required: true,
            trim: true
        },

        ifscCode: {
            type: String,
            required: true,
            uppercase: true,
            trim: true
        },

        bankName: {
            type: String,
            required: true,
            trim: true
        },

        upiId: {
            type: String,
            default: null
        },

        verificationStatus: {
            type: String,
            enum: ["pending", "verified", "rejected"],
            required: true
        },

        changedAt: {
            type: Date,
            default: Date.now
        },

        verifiedAt: {
            type: Date,
            default: null
        },

        changedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        reason: {
            type: String,
            default: null
        }
    },
    { _id: true }
);


const supplierSchema = new mongoose.Schema (
    {
        name: {
            type: String,
            required: true,
            trim: true
        }, 

        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        }, 

        phone: {
            type: String,
            maxlength: 10,
            minlength: 10,
            match: /^[0-9]{10}$/
        },

        bankDetails: {
            accountHolderName: {
                type: String,
                required: true,
                trim: true
            },

            accountNumber: {
                type: String,
                required: true,
                trim: true
            },

            ifscCode: {
                type: String,
                required: true,
                uppercase: true,
                trim: true
            },

            bankName: {
                type: String,
                required: true,
                trim: true
            },

            upiId: {
                type: String,
                default: null
            }
        },

        address: {
            street: String,
            city: String,
            state: String,
            pincode: String 
        },

        gstin: {
            type: String,
            trim: true,
            uppercase: true
        },

        isVerified:  {
            type: Boolean,
            default: false
        },

        isActive: {
            type: Boolean,
            default: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId ,
            ref: "User",
            required: true
        },

        bankDetailsHistory: {
            type: [bankDetailsHistorySchema],
            default: []
        },

        bankDetailsVerifiedAt: {
            type: Date,
            default: null
        }
    }, 
    {
        timestamps: true
    }
);

supplierSchema.index(
    { userId: 1, email: 1 },
    { unique: true }
);

const Supplier = mongoose.model("Supplier", supplierSchema) ;

export default Supplier ;