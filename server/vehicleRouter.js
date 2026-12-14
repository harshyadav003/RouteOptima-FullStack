const express = require("express");
const mongoose = require("mongoose");
const Vehicle = require("./models/Vehicle");
const { requireAuth, requireRole } = require("./middleware/auth");

function createVehicleRouter(){

    const router = express.Router();

    router.use(requireAuth,requireRole("owner"));

    router.post("/",async(req,res)=>{

        const {
            name,registrationNumber,type,capacity
        } = req.body || {};

        if(
            typeof name !== "string" ||
            !name.trim() ||
            name.length > 100 ||
            typeof registrationNumber !== "string" ||
            !registrationNumber.trim() ||
            registrationNumber.length > 30 ||
            !["bike","van","truck"].includes(type) ||
            !Number.isSafeInteger(capacity) ||
            capacity < 1
        ){
            return res.status(400).json({
                error:"Invalid vehicle details"
            });
        }

        try{

            const vehicle = await Vehicle.create({
                ownerId:req.user._id,
                name,
                registrationNumber:
                    registrationNumber.trim().toUpperCase(),
                type,
                capacity,
                status:"available"
            });

            res.status(201).json({
                success:true,
                data:vehicle
            });

        }catch(error){

            if(error.code === 11000){
                return res.status(409).json({
                    error:"Vehicle already registered"
                });
            }

            res.status(500).json({
                error:"Could not create vehicle"
            });
        }
    });

    router.get("/",async(req,res)=>{

        try{

            const vehicles = await Vehicle.find({
                ownerId:req.user._id
            }).sort({createdAt:-1}).limit(100);

            res.json({
                success:true,
                data:vehicles
            });

        }catch{
            res.status(500).json({
                error:"Could not retrieve vehicles"
            });
        }
    });

    router.patch("/:id/status",async(req,res)=>{

        const {status} = req.body || {};

        if(
            !mongoose.isObjectIdOrHexString(req.params.id) ||
            !["available","maintenance","inactive"].includes(status)
        ){
            return res.status(400).json({
                error:"Invalid vehicle status"
            });
        }

        try{

            const vehicle = await Vehicle.findOneAndUpdate({
                _id:req.params.id,
                ownerId:req.user._id,
                status:{$in:["available","maintenance","inactive"]}
            },{
                $set:{status}
            },{
                returnDocument:"after",
                runValidators:true
            });

            if(!vehicle){
                return res.status(404).json({
                    error:"Vehicle unavailable for modification"
                });
            }

            res.json({
                success:true,
                data:vehicle
            });

        }catch{
            res.status(500).json({
                error:"Could not update vehicle"
            });
        }
    });

    return router;
}

module.exports = createVehicleRouter;

