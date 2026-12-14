const express = require("express");
const planFleet = require("../engine/fleetLocalSearch");
const { routeDistance } = require("../engine/routeUtils");

function createFleetRouter(getMatrix, getGeometry) {
    const router = express.Router();

    router.post("/optimize", async (req, res) => {
        const {
            locations,
            demands,
            vehicles,
            includeGeometry
        } = req.body || {};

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
                error: "Invalid locations"
            });
        }

        const validDemands =
            Array.isArray(demands) &&
            demands.length === locations.length &&
            demands[0] === 0 &&
            demands.slice(1).every(d =>
                Number.isSafeInteger(d) && d > 0
            );

        if (!validDemands) {
            return res.status(400).json({
                error: "Invalid delivery weights"
            });
        }

        const validVehicles =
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
            );

        if (!validVehicles ||
            new Set(vehicles.map(v => v.id)).size !== vehicles.length) {
            return res.status(400).json({
                error: "Invalid vehicles"
            });
        }

        let matrix;

        try {
            matrix = await getMatrix(locations);
        } catch (error) {
            return res.status(502).json({
                error: "Road routing service unavailable"
            });
        }

        try {
            const { distances, durations } = matrix;

            const result = planFleet(
                distances,
                demands,
                vehicles
            );

            const routes = [];

            for (const vehicle of result.routes) {
                const stops = vehicle.route.map(
                    i => locations[i]
                );

                const active = vehicle.route.length > 2;

                let road = null;
                let geometryWarning = null;

                if (includeGeometry === true && active) {
                    try {
                        road = await getGeometry(stops);
                    } catch (error) {
                        geometryWarning =
                            "Road geometry unavailable";
                    }
                }

                routes.push({
                    ...vehicle,
                    active,
                    stops,
                    deliveryCount: vehicle.route.length - 2,
                    utilization:
                        vehicle.load / vehicle.capacity * 100,
                    travelTimeSeconds:
                        routeDistance(durations, vehicle.route),
                    geometry: road?.geometry ?? null,
                    roadDistanceMeters: road?.distance ?? null,
                    roadDurationSeconds: road?.duration ?? null,
                    geometryWarning
                });
            }

            res.json({
                success: true,
                data: {
                    ...result,
                    routes,
                    assignedCount:
                        locations.length - 1 -
                        result.unassigned.length,
                    unassignedStops:
                        result.unassigned.map(i => locations[i]),
                    vehiclesUsed:
                        routes.filter(v => v.active).length,
                    distanceUnit: "meters"
                }
            });
        } catch (error) {
            res.status(500).json({
                error: "Fleet optimization failed"
            });
        }
    });

    return router;
}

module.exports = createFleetRouter;

