const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        maxlength: 254
    },

    passwordHash: {
        type: String,
        required: true,
        select: false
    },

    role: {
        type: String,
        enum: ["personal", "owner", "driver"],
        default: "owner"
    },

    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    active: {
        type: Boolean,
        default: true
    }

}, {
    timestamps: true,
    bufferCommands: false
});

module.exports = mongoose.model("User", userSchema);

