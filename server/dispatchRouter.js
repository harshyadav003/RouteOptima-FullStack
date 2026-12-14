const {
    confirmDispatch,
    DispatchConflict
} = require("./services/confirmDispatch.js");

const Dispatch = require("./models/Dispatch");
const express = require("express");
const mongoose = require("mongoose");

const Order = require("./models/Order");
const Vehicle = require("./models/Vehicle");

const getRoadMatrix = require("./roadMatrix");
const optimizeFleet = require("../engine/fleetLocalSearch");

const {
    requireAuth,
    requireRole
} = require("./middleware/auth");

function validIds(ids,max){

    return Array.isArray(ids) &&
        ids.length > 0 &&
        ids.length <= max &&
        ids.every(id =>
            typeof id === "string" &&
            mongoose.isObjectIdOrHexString(id)
        ) &&
        new Set(ids.map(id=>id.toLowerCase())).size === ids.length;
}

function createDispatchRouter(getMatrix=getRoadMatrix){

    const router = express.Router();

    router.use(requireAuth,requireRole("owner"));

    router.post(["/preview","/confirm"],async(req,res)=>{

        const {
            orderIds,
            vehicleIds,
            depot
        } = req.body || {};

        if(
            !validIds(orderIds,24) ||
            !validIds(vehicleIds,8) ||
            !depot ||
            !Number.isFinite(depot.lat) ||
            !Number.isFinite(depot.lng) ||
            Math.abs(depot.lat)>90 ||
            Math.abs(depot.lng)>180
        ){
            return res.status(400).json({
                error:"Invalid dispatch input"
            });
        }

        try{

            const ownerId = req.user._id;

            const [orders,vehicles] = await Promise.all([

                Order.find({
                    _id:{$in:orderIds},
                    ownerId,
                    status:"pending"
                }).lean(),

                Vehicle.find({
                    _id:{$in:vehicleIds},
                    ownerId,
                    status:"available"
                }).lean()

            ]);

            if(
                orders.length !== orderIds.length ||
                vehicles.length !== vehicleIds.length
            ){
                return res.status(409).json({
                    error:"Selected orders or vehicles unavailable"
                });
            }

            const locations = [
                {
                    name:"Depot",
                    lat:depot.lat,
                    lng:depot.lng
                },
                ...orders.map(order=>({
                    name:order.customerName,
                    lat:order.lat,
                    lng:order.lng
                }))
            ];

            const demands = [
                0,
                ...orders.map(order=>order.demand)
            ];

            const fleet = vehicles.map(vehicle=>({
                id:String(vehicle._id),
                capacity:vehicle.capacity
            }));

            let matrix;

            try{
                matrix = await getMatrix(locations);
            }catch{
                return res.status(502).json({
                    error:"Road routing provider unavailable"
                });
            }

            const result = optimizeFleet(
                matrix.distances,
                demands,
                fleet
            );

            const routes = result.routes.map(route=>{

                const vehicle = vehicles.find(
                    v=>String(v._id)===String(route.id)
                );

                return {
                    vehicleId:String(vehicle._id),
                    vehicleName:vehicle.name,
                    capacity:route.capacity,
                    load:route.load,
                    distanceMeters:route.totalDistance,

                    deliveries:route.route
                        .filter(index=>index!==0)
                        .map(index=>({
                            orderId:String(orders[index-1]._id),
                            customerName:orders[index-1].customerName,
                            address:orders[index-1].address,
                            demand:orders[index-1].demand
                        })),

                    stops:route.route.map(
                        index=>locations[index]
                    )
                };
            });

            if(req.path === "/confirm"){

                if(!result.complete){
                    return res.status(409).json({
                        error:"Unassigned deliveries remain"
                    });
                }

                const dispatch = await confirmDispatch(
                    ownerId,
                    {
                        lat:depot.lat,
                        lng:depot.lng
                    },
                    {
                        complete:result.complete,
                        routes
                    }
                );

                return res.status(201).json({
                    success:true,
                    data:dispatch
                });
            }

            res.json({
                success:true,
                data:{
                    preview:true,
                    complete:result.complete,
                    totalDistanceMeters:result.totalDistance,
                    routes,

                    unassigned:result.unassigned.map(
                        index=>String(orders[index-1]._id)
                    ),

                    orderCount:orders.length,

                    vehiclesUsed:routes.filter(
                        route=>route.deliveries.length>0
                    ).length
                }
            });

        }catch(error){

            if(error instanceof DispatchConflict){
                return res.status(409).json({
                    error:error.message
                });
            }

            console.error("Dispatch failed:",error.name);

            res.status(500).json({
                error:"Dispatch optimization failed"
            });
        }
    });

    router.get("/history",async(req,res)=>{

        try{

            const dispatches = await Dispatch.find({
                ownerId:req.user._id
            })
            .sort({createdAt:-1})
            .limit(100);

            res.json({
                success:true,
                data:dispatches
            });

        }catch{

            res.status(500).json({
                error:"Could not retrieve dispatch history"
            });
        }
    });

    return router;
}

module.exports = createDispatchRouter;


