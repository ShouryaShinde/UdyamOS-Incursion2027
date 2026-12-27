import mongoose from "mongoose" ;
import bcrypt from "bcryptjs";
import { maskAccountNumber } from "../utils/masking.js";


//User collection Schema
const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            unique: true,
            required: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: true,
            minlength: 8,
            select: false
        },

        shopname: {
            type: String,
            required: true,
            trim: true,
            alias: "businessName"
        },

        phone: {
            type: String,
            trim: true,
            default: null
        },

        businessAddress: {
            street: { type: String, trim: true },
            city: { type: String, trim: true },
            state: { type: String, trim: true },
            pincode: { type: String, trim: true }
        },

        isActive: {
            type: Boolean,
            default: true
        },

        payerBankDetails: {
            accountHolderName: { type: String, trim: true, default: null },
            accountNumber: { type: String, trim: true, default: null },
            ifscCode: { type: String, trim: true, uppercase: true, default: null },
            bankName: { type: String, trim: true, default: null },
            upiId: { type: String, trim: true, default: null }
        }
    }, 
    {
        // Stores timestamp, createdAt, updatedAt
        timestamps: true,
        toJSON: {
            transform(_doc, ret) {
                delete ret.password;
                if (ret.payerBankDetails?.accountNumber) {
                    ret.payerBankDetails = {
                        ...ret.payerBankDetails,
                        accountNumber: maskAccountNumber(ret.payerBankDetails.accountNumber)
                    };
                }
                return ret;
            }
        }
    }
);

//Hash password before saving
userSchema.pre("save", async function() {
    if(!this.isModified("password")) return ;

    this.password = await bcrypt.hash(this.password, 12) ;
});

// Compare passwords
userSchema.methods.comparePasswords = async function (password) {
    return bcrypt.compare(password, this.password) ;
}

userSchema.index(
    { phone: 1 },
    {
        unique: true,
        partialFilterExpression: { phone: { $type: "string" } }
    }
);

const User = mongoose.model("User", userSchema);

export default User ;
