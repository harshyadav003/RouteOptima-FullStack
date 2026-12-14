const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({

    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    customerName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },

    address: {
        type: String,
        required: true,
        maxlength: 300
    },

    lat: {
        type: Number,
        required: true,
        min: -90,
        max: 90
    },

    lng: {
        type: Number,
        required: true,
        min: -180,
        max: 180
    },

    demand: {
        type: Number,
        required: true,
        min: 1,
        validate: Number.isInteger
    },

    priority: {
        type: String,
        enum: ["normal", "high", "urgent"],
        default: "normal"
    },

    status: {
        type: String,
        enum: [
            "pending",
            "assigned",
            "in-transit",
            "delivered",
            "failed",
            "cancelled"
        ],
        default: "pending"
    }

}, {
    timestamps: true,
    bufferCommands: false
});

orderSchema.index({
    ownerId: 1,
    status: 1,
    createdAt: -1
});

module.exports = mongoose.model("Order", orderSchema);
