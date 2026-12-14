const mongoose = require("mongoose");
const Order = require("../models/Order");
const Vehicle = require("../models/Vehicle");
const User = require("../models/User");
const Dispatch = require("../models/Dispatch");

class DispatchConflict extends Error {}

async function confirmDispatch(ownerId,depot,preview){

    if(!preview.complete){
        throw new DispatchConflict("Unassigned deliveries remain");
    }

    const routes = preview.routes.filter(
        route=>route.deliveries.length>0
    );

    if(!routes.length){
        throw new DispatchConflict("No deliveries assigned");
    }

    const session = await mongoose.startSession();

    let dispatchId;

    try{

        await session.withTransaction(async()=>{

            const assignments = [];
            const seenOrders = new Set();
            const seenVehicles = new Set();

            for(const route of routes){

                if(seenVehicles.has(route.vehicleId)){
                    throw new DispatchConflict("Duplicate vehicle");
                }

                seenVehicles.add(route.vehicleId);

                const vehicle = await Vehicle.findOne({
                    _id:route.vehicleId,
                    ownerId,
                    status:"available",
                    driverId:{$ne:null}
                }).session(session);

                if(!vehicle){
                    throw new DispatchConflict(
                        "Vehicle unavailable or driver missing"
                    );
                }

                const driver = await User.findOne({
                    _id:vehicle.driverId,
                    ownerId,
                    role:"driver",
                    active:true
                }).session(session);

                if(!driver){
                    throw new DispatchConflict("Driver unavailable");
                }

                const orderIds = route.deliveries.map(
                    delivery=>delivery.orderId
                );

                let load = 0;

                for(const id of orderIds){

                    if(seenOrders.has(id)){
                        throw new DispatchConflict("Duplicate order");
                    }

                    seenOrders.add(id);

                    const order = await Order.findOneAndUpdate({
                        _id:id,
                        ownerId,
                        status:"pending"
                    },{
                        $set:{status:"assigned"}
                    },{
                        returnDocument:"after",
                        session
                    });

                    if(!order){
                        throw new DispatchConflict(
                            "Order already assigned or unavailable"
                        );
                    }

                    load += order.demand;
                }

                if(load>vehicle.capacity){
                    throw new DispatchConflict(
                        "Vehicle capacity exceeded"
                    );
                }

                const updated = await Vehicle.updateOne({
                    _id:vehicle._id,
                    ownerId,
                    status:"available",
                    driverId:driver._id
                },{
                    $set:{status:"assigned"}
                },{session});

                if(updated.modifiedCount!==1){
                    throw new DispatchConflict(
                        "Vehicle already assigned"
                    );
                }

                assignments.push({
                    vehicleId:vehicle._id,
                    driverId:driver._id,
                    orderIds,
                    load,
                    distanceMeters:route.distanceMeters
                });
            }

            const [dispatch] = await Dispatch.create([{
                ownerId,
                depot,
                assignments,
                totalDistanceMeters:assignments.reduce(
                    (sum,a)=>sum+a.distanceMeters,0
                ),
                status:"confirmed"
            }],{session});

            dispatchId = dispatch._id;

        });

        return Dispatch.findById(dispatchId);

    }finally{

        await session.endSession();
    }
}

module.exports = {
    confirmDispatch,
    DispatchConflict
};

