const express = require("express");
const mongoose = require("mongoose");
const User = require("./models/User");
const Vehicle = require("./models/Vehicle");

const { hashPassword } = require("./utils/password");

const {
    requireAuth,
    requireRole
} = require("./middleware/auth");

function createDriverRouter(){

    const router = express.Router();

    router.use(requireAuth, requireRole("owner"));

    router.post("/",async(req,res)=>{

        const {name,email,password} = req.body || {};

        if(
            typeof name !== "string" ||
            !name.trim() ||
            name.length > 100 ||
            typeof email !== "string" ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            typeof password !== "string" ||
            password.length < 12 ||
            password.length > 128
        ){
            return res.status(400).json({
                error:"Invalid driver details"
            });
        }

        try{

            const driver = await User.create({
                name:name.trim(),
                email:email.trim().toLowerCase(),
                passwordHash:await hashPassword(password),
                role:"driver",
                ownerId:req.user._id
            });

            res.status(201).json({
                success:true,
                data:{
                    id:driver._id,
                    name:driver.name,
                    email:driver.email,
                    role:driver.role
                }
            });

        }catch(error){

            if(error.code===11000){
                return res.status(409).json({
                    error:"Email already registered"
                });
            }

            res.status(500).json({
                error:"Could not create driver"
            });
        }
    });

    router.get("/",async(req,res)=>{

        try{

            const drivers = await User.find({
                ownerId:req.user._id,
                role:"driver"
            }).select("name email role active createdAt")
              .sort({createdAt:-1})
              .limit(100);

            res.json({
                success:true,
                data:drivers
            });

        }catch{

            res.status(500).json({
                error:"Could not retrieve drivers"
            });
        }
    });

    router.patch("/:id/vehicle",async(req,res)=>{

        const {vehicleId} = req.body || {};

        if(
            !mongoose.isObjectIdOrHexString(req.params.id) ||
            typeof vehicleId !== "string" ||
            !mongoose.isObjectIdOrHexString(vehicleId)
        ){
            return res.status(400).json({
                error:"Invalid driver or vehicle ID"
            });
        }

        try{

            const ownerId = req.user._id;

            const driver = await User.findOne({
                _id:req.params.id,
                ownerId,
                role:"driver",
                active:true
            });

            if(!driver){
                return res.status(404).json({
                    error:"Driver not found"
                });
            }

            const vehicle = await Vehicle.findOneAndUpdate({
                _id:vehicleId,
                ownerId,
                status:"available",
                driverId:null
            },{
                $set:{driverId:driver._id}
            },{
                returnDocument:"after",
                runValidators:true
            });

            if(!vehicle){
                return res.status(409).json({
                    error:"Vehicle unavailable for assignment"
                });
            }

            res.json({
                success:true,
                data:vehicle
            });

        }catch(error){

            if(error.code===11000){
                return res.status(409).json({
                    error:"Driver already has a vehicle"
                });
            }

            res.status(500).json({
                error:"Driver assignment failed"
            });
        }
    });

    return router;
}

module.exports = createDriverRouter;

