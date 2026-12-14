const mongoose = require("mongoose");

const vehicleSchema = new mongoose.Schema({

    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },

    registrationNumber: {
        type: String,
        required: true,
        trim: true,
        uppercase: true,
        maxlength: 30
    },

    type: {
        type: String,
        enum: ["bike", "van", "truck"],
        required: true
    },

    capacity: {
        type: Number,
        required: true,
        min: 1,
        validate: Number.isInteger
    },

    driverId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    status: {
        type: String,
        enum: [
            "available",
            "assigned",
            "maintenance",
            "inactive"
        ],
        default: "available"
    }

}, {
    timestamps: true,
    bufferCommands: false
});

vehicleSchema.index({
    ownerId: 1,
    registrationNumber: 1
}, {
    unique: true
});

vehicleSchema.index(
    {driverId:1},
    {
        unique:true,
        partialFilterExpression:{
            driverId:{$type:"objectId"}
        }
    }
);

module.exports = mongoose.model("Vehicle", vehicleSchema);

