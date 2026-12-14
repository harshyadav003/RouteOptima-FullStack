const express = require("express");
const plan = require("../engine/timeWindowPlanner");
const { routeDistance } = require("../engine/routeUtils");

function createTimeWindowRouter(getMatrix, getGeometry) {
    const router = express.Router();

    router.post("/", async (req,res) => {

        const {
            locations,
            demands,
            vehicles,
            windows,
            shift
        } = req.body || {};

        const validTime = t =>
            Number.isSafeInteger(t) &&
            t >= 0 && t <= 86400;

        const validLocations =
            Array.isArray(locations) &&
            locations.length >= 2 &&
            locations.length <= 25 &&
            locations.every(p =>
                p &&
                typeof p.name === "string" &&
                p.name.trim().length > 0 &&
                p.name.length <= 100 &&
                Number.isFinite(p.lat) &&
                Number.isFinite(p.lng) &&
                Math.abs(p.lat) <= 90 &&
                Math.abs(p.lng) <= 180
            );

        if (!validLocations) {
            return res.status(400).json({
                error:"Invalid locations"
            });
        }

        const valid =
            Array.isArray(demands) &&
            demands.length === locations.length &&
            demands[0] === 0 &&
            demands.slice(1).every(d =>
                Number.isSafeInteger(d) && d > 0
            ) &&
            Array.isArray(vehicles) &&
            vehicles.length >= 1 &&
            vehicles.length <= 8 &&
            vehicles.every(v =>
                v &&
                typeof v.id === "string" &&
                v.id.trim().length > 0 &&
                v.id.length <= 50 &&
                Number.isSafeInteger(v.capacity) &&
                v.capacity > 0
            ) &&
            new Set(vehicles.map(v=>v.id)).size
                === vehicles.length &&
            Array.isArray(windows) &&
            windows.length === locations.length &&
            windows.slice(1).every(w =>
                w &&
                validTime(w.earliest) &&
                validTime(w.latest) &&
                validTime(w.serviceSeconds) &&
                w.earliest <= w.latest
            ) &&
            shift &&
            validTime(shift.start) &&
            validTime(shift.end) &&
            shift.start <= shift.end;

        if (!valid) {
            return res.status(400).json({
                error:"Invalid scheduling constraints"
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
            const result = plan(
                matrix.durations,
                demands,
                vehicles,
                windows,
                shift
            );

            const routes = result.routes.map(v=>({
                ...v,
                totalDistance:routeDistance(
                    matrix.distances,v.route
                ),
                stops:v.route.map(i=>locations[i]),
                schedule:v.schedule.map(s=>({
                    ...s,
                    name:locations[s.stop].name
                }))
            }));

            if (req.body.includeGeometry === true) {
                for (const v of routes) {
                    v.geometry = null;
                    v.geometryWarning = null;

                    if (v.route.length <= 2) continue;

                    try {
                        const road = await getGeometry(v.stops);
                        v.geometry = road.geometry;
                        v.roadDistanceMeters = road.distance;
                        v.roadDurationSeconds = road.duration;
                    } catch {
                        v.geometryWarning = "Road geometry unavailable";
                    }
                }
            }

            res.json({
                success:true,
                data:{
                    ...result,
                    routes,
                    assignedCount:locations.length-1-
                        result.unassigned.length,
                    totalDistance:routes.reduce(
                        (sum,v)=>sum+v.totalDistance,0
                    ),
                    unassignedStops:result.unassigned.map(
                        i=>locations[i]
                    ),
                    distanceUnit:"meters",
                    timeUnit:"seconds",
                    shift
                }
            });

        } catch {
            res.status(500).json({
                error:"Schedule optimization failed"
            });
        }
    });

    return router;
}

module.exports = createTimeWindowRouter;

