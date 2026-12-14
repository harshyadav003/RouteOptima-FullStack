const express = require("express");
const replan = require("../engine/replanRoute");
const { routeDistance } = require("../engine/routeUtils");

function createReplanRouter(getMatrix,getGeometry) {

    const router = express.Router();

    router.post("/",async(req,res)=>{

        const {
            locations,
            current,
            deliveries,
            completed = [],
            depot = 0,
            returnToDepot = true,
            objective = "distance",
            includeGeometry = false
        } = req.body || {};

        const validLocations =
            Array.isArray(locations) &&
            locations.length >= 2 &&
            locations.length <= 25 &&
            locations.every(p=>
                p &&
                typeof p.name === "string" &&
                p.name.trim().length > 0 &&
                p.name.length <= 100 &&
                Number.isFinite(p.lat) &&
                Number.isFinite(p.lng) &&
                Math.abs(p.lat)<=90 &&
                Math.abs(p.lng)<=180
            );

        if (!validLocations) {
            return res.status(400).json({
                error:"Invalid locations"
            });
        }

        const validIndex = i =>
            Number.isInteger(i) &&
            i>=0 && i<locations.length;

        const valid =
            validIndex(current) &&
            validIndex(depot) &&
            typeof returnToDepot === "boolean" &&
            typeof includeGeometry === "boolean" &&
            ["distance","duration"].includes(objective) &&
            Array.isArray(deliveries) &&
            Array.isArray(completed) &&
            deliveries.length<=24 &&
            deliveries.every(validIndex) &&
            completed.every(validIndex) &&
            !deliveries.includes(depot) &&
            new Set(deliveries).size===deliveries.length &&
            new Set(completed).size===completed.length &&
            completed.every(i=>deliveries.includes(i)) &&
            (
                !deliveries.includes(current) ||
                completed.includes(current)
            );

        if (!valid) {
            return res.status(400).json({
                error:"Invalid replanning constraints"
            });
        }

        let matrix;

        try {
            matrix = await getMatrix(locations);
        } catch {
            return res.status(502).json({
                error:"Road routing service unavailable"
            });
        }

        try {

            const costs = objective === "duration"
                ? matrix.durations
                : matrix.distances;

            const result = replan(costs,{
                current,
                deliveries,
                completed,
                depot,
                returnToDepot
            });

            const stops = result.route.map(i=>locations[i]);

            let road = null;
            let geometryWarning = null;

            if (includeGeometry && stops.length>1) {
                try {
                    road = await getGeometry(stops);
                } catch {
                    geometryWarning =
                        "Replanning successful, geometry unavailable";
                }
            }

            res.json({
                success:true,
                data:{
                    ...result,
                    objective,
                    objectiveUnit:objective==="duration"
                        ?"seconds":"meters",

                    totalDistance:routeDistance(
                        matrix.distances,result.route
                    ),

                    travelTimeSeconds:routeDistance(
                        matrix.durations,result.route
                    ),

                    stops,
                    completedStops:completed.map(
                        i=>locations[i]
                    ),
                    remainingStops:result.remaining.map(
                        i=>locations[i]
                    ),

                    geometry:road?.geometry ?? null,
                    roadDistanceMeters:road?.distance ?? null,
                    roadDurationSeconds:road?.duration ?? null,
                    geometryWarning
                }
            });

        } catch {
            res.status(500).json({
                error:"Route replanning failed"
            });
        }
    });

    return router;
}

module.exports = createReplanRouter;
