const express = require("express");
const mongoose = require("mongoose");
const RoutePlan = require("./models/RoutePlan");

const {
    requireAuth,
    requireRole
} = require("./middleware/auth");

function createPlanRouter() {

    const router = express.Router();

    router.use(requireAuth,requireRole("owner","personal"));

    router.post("/",async(req,res)=>{

        const {title,mode,input,result} = req.body || {};

        if (
            typeof title !== "string" ||
            !title.trim() ||
            title.length > 120 ||
            !["single","fleet","time-windows","replan"]
                .includes(mode) ||
            !input || typeof input !== "object" ||
            Array.isArray(input) ||
            !result || typeof result !== "object" ||
            Array.isArray(result)
        ) {
            return res.status(400).json({
                error:"Invalid route plan"
            });
        }

        try {

            const plan = await RoutePlan.create({
                ownerId:req.user._id,
                title:title.trim(),
                mode,
                input,
                result,
                status:"draft"
            });

            res.status(201).json({
                success:true,
                data:plan
            });

        } catch {
            res.status(500).json({
                error:"Could not save route plan"
            });
        }
    });

    router.get("/",async(req,res)=>{

        try {

            const plans = await RoutePlan.find({
                ownerId:req.user._id
            })
            .select("title mode status createdAt updatedAt")
            .sort({createdAt:-1})
            .limit(100);

            res.json({
                success:true,
                data:plans
            });

        } catch {
            res.status(500).json({
                error:"Could not retrieve plans"
            });
        }
    });

    router.get("/:id",async(req,res)=>{

        if (!mongoose.isObjectIdOrHexString(req.params.id)) {
            return res.status(400).json({
                error:"Invalid plan ID"
            });
        }

        try {

            const plan = await RoutePlan.findOne({
                _id:req.params.id,
                ownerId:req.user._id
            });

            if (!plan) {
                return res.status(404).json({
                    error:"Plan not found"
                });
            }

            res.json({
                success:true,
                data:plan
            });

        } catch {
            res.status(500).json({
                error:"Could not retrieve plan"
            });
        }
    });

    router.delete("/:id",async(req,res)=>{

        if (!mongoose.isObjectIdOrHexString(req.params.id)) {
            return res.status(400).json({
                error:"Invalid plan ID"
            });
        }

        try {

            const plan = await RoutePlan.findOneAndDelete({
                _id:req.params.id,
                ownerId:req.user._id,
                status:"draft"
            });

            if (!plan) {
                return res.status(404).json({
                    error:"Draft plan not found"
                });
            }

            res.json({
                success:true,
                message:"Draft plan deleted"
            });

        } catch {
            res.status(500).json({
                error:"Could not delete plan"
            });
        }
    });

    return router;
}

module.exports = createPlanRouter;

