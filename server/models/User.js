import mongoose from "mongoose" ;
import bcrypt from "bcrypt" ;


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
            trim: true
        }
    }, 
    {
        // Stores timestamp, createdAt, updatedAt
        timestamps: true     
    }
);

//Hash password before saving
userSchema.pre("save", async function() {
    if(!this.isModified("password")) return ;

    this.password = bcrypt.hash(this.password, 12) ;
});

// Compare passwords
userSchema.methods.comparePasswords = async function (password) {
    return bcrypt.compare(password, this.password) ;
}

const User = mongoose.model("User", userSchema);

export default User ;
