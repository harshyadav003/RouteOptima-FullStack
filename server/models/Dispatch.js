const mongoose = require("mongoose");

const assignmentSchema = new mongoose.Schema({

    vehicleId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Vehicle",
        required:true
    },

    driverId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },

    orderIds:[{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Order"
    }],

    load:{
        type:Number,
        required:true
    },

    distanceMeters:{
        type:Number,
        required:true
    },

    status:{
        type:String,
        enum:["assigned","in-transit","completed","cancelled"],
        default:"assigned"
    }

});

const dispatchSchema = new mongoose.Schema({

    ownerId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },

    depot:{
        lat:{type:Number,required:true},
        lng:{type:Number,required:true}
    },

    assignments:[assignmentSchema],

    totalDistanceMeters:{
        type:Number,
        required:true
    },

    status:{
        type:String,
        enum:["confirmed","in-progress","completed","cancelled"],
        default:"confirmed"
    }

},{
    timestamps:true,
    bufferCommands:false
});

dispatchSchema.index({ownerId:1,createdAt:-1});
dispatchSchema.index({"assignments.driverId":1,status:1});

module.exports = mongoose.model("Dispatch",dispatchSchema);
