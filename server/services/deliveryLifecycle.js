const mongoose = require("mongoose");
const Order = require("../models/Order");
const Vehicle = require("../models/Vehicle");
const Dispatch = require("../models/Dispatch");

class LifecycleConflict extends Error {}

async function updateDelivery(
    driver,
    dispatchId,
    orderId,
    action
){

    const session = await mongoose.startSession();

    try{

        await session.withTransaction(async()=>{

            const dispatch = await Dispatch.findOne({
                _id:dispatchId,
                ownerId:driver.ownerId,
                status:{$in:["confirmed","in-progress"]},
                "assignments.driverId":driver._id
            }).session(session);

            if(!dispatch){
                throw new LifecycleConflict("Dispatch unavailable");
            }

            const assignment = dispatch.assignments.find(a=>
                String(a.driverId)===String(driver._id) &&
                a.orderIds.some(id=>String(id)===orderId)
            );

            if(!assignment){
                throw new LifecycleConflict("Delivery not assigned");
            }

            const transitions = {
                start:{
                    from:"assigned",
                    to:"in-transit"
                },
                complete:{
                    from:"in-transit",
                    to:"delivered"
                }
            };

            const transition = transitions[action];

            if(!transition){
                throw new LifecycleConflict("Invalid action");
            }

            const order = await Order.findOneAndUpdate({
                _id:orderId,
                ownerId:driver.ownerId,
                status:transition.from
            },{
                $set:{status:transition.to}
            },{
                returnDocument:"after",
                session
            });

            if(!order){
                throw new LifecycleConflict(
                    "Invalid delivery status transition"
                );
            }

            assignment.status = "in-transit";
            dispatch.status = "in-progress";

            const remaining = await Order.countDocuments({
                _id:{$in:assignment.orderIds},
                ownerId:driver.ownerId,
                status:{$ne:"delivered"}
            }).session(session);

            if(remaining===0){

                assignment.status="completed";

                const vehicle = await Vehicle.updateOne({
                    _id:assignment.vehicleId,
                    ownerId:driver.ownerId,
                    driverId:driver._id,
                    status:"assigned"
                },{
                    $set:{status:"available"}
                },{session});

                if(vehicle.modifiedCount!==1){
                    throw new LifecycleConflict(
                        "Vehicle status conflict"
                    );
                }
            }

            if(dispatch.assignments.every(
                a=>a.status==="completed"
            )){
                dispatch.status="completed";
            }

            await dispatch.save({session});

        });

        return {success:true};

    }finally{

        await session.endSession();
    }
}

module.exports = {
    updateDelivery,
    LifecycleConflict
};
