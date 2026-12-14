const express = require("express");
const mongoose = require("mongoose");
const Order = require("./models/Order");
const { requireAuth, requireRole } = require("./middleware/auth");

function createOrderRouter() {

    const router = express.Router();

    router.use(requireAuth, requireRole("owner"));

    router.post("/", async (req,res) => {

        const {
            customerName,address,lat,lng,
            demand,priority = "normal"
        } = req.body || {};

        if (
            typeof customerName !== "string" ||
            !customerName.trim() ||
            customerName.length > 100 ||
            typeof address !== "string" ||
            !address.trim() ||
            address.length > 300 ||
            !Number.isFinite(lat) ||
            !Number.isFinite(lng) ||
            Math.abs(lat) > 90 ||
            Math.abs(lng) > 180 ||
            !Number.isSafeInteger(demand) ||
            demand < 1 ||
            !["normal","high","urgent"].includes(priority)
        ) {
            return res.status(400).json({
                error:"Invalid order details"
            });
        }

        try {

            const order = await Order.create({
                ownerId:req.user._id,
                customerName,
                address,
                lat,lng,demand,priority,
                status:"pending"
            });

            res.status(201).json({
                success:true,
                data:order
            });

        } catch {
            res.status(500).json({
                error:"Could not create order"
            });
        }
    });

    router.get("/",async(req,res)=>{

        try {

            const orders = await Order.find({
                ownerId:req.user._id
            }).sort({createdAt:-1}).limit(100);

            res.json({
                success:true,
                data:orders
            });

        } catch {
            res.status(500).json({
                error:"Could not retrieve orders"
            });
        }
    });

    router.patch("/:id/cancel",async(req,res)=>{

        if(!mongoose.isObjectIdOrHexString(req.params.id)){
            return res.status(400).json({
                error:"Invalid order ID"
            });
        }

        try {

            const order = await Order.findOneAndUpdate({
                _id:req.params.id,
                ownerId:req.user._id,
                status:"pending"
            },{
                $set:{status:"cancelled"}
            },{
                returnDocument:"after",
                runValidators:true
            });

            if(!order){
                return res.status(404).json({
                    error:"Pending order not found"
                });
            }

            res.json({
                success:true,
                data:order
            });

        } catch {
            res.status(500).json({
                error:"Could not cancel order"
            });
        }
    });

    return router;
}

module.exports = createOrderRouter;

