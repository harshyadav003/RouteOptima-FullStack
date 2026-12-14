const mongoose = require("mongoose");

const routePlanSchema = new mongoose.Schema({

    ownerId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true,
        index:true
    },

    title:{
        type:String,
        required:true,
        trim:true,
        maxlength:120
    },

    mode:{
        type:String,
        enum:[
            "single",
            "fleet",
            "time-windows",
            "replan"
        ],
        required:true
    },

    status:{
        type:String,
        enum:[
            "draft",
            "planned",
            "in-progress",
            "completed",
            "cancelled"
        ],
        default:"planned"
    },

    input:{
        type:mongoose.Schema.Types.Mixed,
        required:true
    },

    result:{
        type:mongoose.Schema.Types.Mixed,
        required:true
    }

},{
    timestamps:true,
    bufferCommands:false
});

routePlanSchema.index({ownerId:1,createdAt:-1});

module.exports = mongoose.model(
    "RoutePlan",
    routePlanSchema
);

