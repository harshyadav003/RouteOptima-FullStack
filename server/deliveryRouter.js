const express = require("express");
const mongoose = require("mongoose");

const Dispatch = require("./models/Dispatch");
const Order = require("./models/Order");

const {
    requireAuth,
    requireRole
} = require("./middleware/auth");

const {
    updateDelivery,
    LifecycleConflict
} = require("./services/deliveryLifecycle");

function createDeliveryRouter(){

    const router = express.Router();

    router.use(requireAuth,requireRole("driver"));

    router.get("/",async(req,res)=>{

        try{

            const dispatches = await Dispatch.find({
                ownerId:req.user.ownerId,
                "assignments.driverId":req.user._id
            }).sort({createdAt:-1})
              .limit(100)
              .lean();

            const deliveries = [];

            for(const dispatch of dispatches){

                const assignments = dispatch.assignments.filter(
                    a=>String(a.driverId)===String(req.user._id)
                );

                for(const assignment of assignments){

                    const orders = await Order.find({
                        ownerId:req.user.ownerId,
                        _id:{$in:assignment.orderIds}
                    }).lean();

                    const byId = new Map(
                        orders.map(o=>[String(o._id),o])
                    );

                    deliveries.push({
                        dispatchId:dispatch._id,
                        assignmentId:assignment._id,
                        vehicleId:assignment.vehicleId,
                        depot:dispatch.depot,
                        status:assignment.status,
                        distanceMeters:assignment.distanceMeters,
                        orders:assignment.orderIds
                            .map(id=>byId.get(String(id)))
                            .filter(Boolean)
                    });
                }
            }

            res.json({
                success:true,
                data:deliveries
            });

        }catch{

            res.status(500).json({
                error:"Could not retrieve deliveries"
            });
        }
    });

    router.patch(
        "/:dispatchId/orders/:orderId",
        async(req,res)=>{

            const {dispatchId,orderId} = req.params;
            const {action} = req.body || {};

            if(
                !mongoose.isObjectIdOrHexString(dispatchId) ||
                !mongoose.isObjectIdOrHexString(orderId) ||
                !["start","complete"].includes(action)
            ){
                return res.status(400).json({
                    error:"Invalid delivery update"
                });
            }

            try{

                const result = await updateDelivery(
                    req.user,
                    dispatchId,
                    orderId.toLowerCase(),
                    action
                );

                res.json(result);

            }catch(error){

                if(error instanceof LifecycleConflict){
                    return res.status(409).json({
                        error:error.message
                    });
                }

                res.status(500).json({
                    error:"Delivery update failed"
                });
            }
        }
    );

    return router;
}

module.exports = createDeliveryRouter;
