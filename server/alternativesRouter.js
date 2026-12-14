const express = require("express");
const getAlternatives = require("./roadAlternatives");

function createAlternativesRouter(search = getAlternatives) {
    const router = express.Router();

    router.post("/", async (req, res) => {
        const locations = req.body?.locations;

        const valid =
            Array.isArray(locations) &&
            locations.length === 2 &&
            locations.every(p =>
                p &&
                Number.isFinite(p.lat) &&
                Number.isFinite(p.lng) &&
                Math.abs(p.lat) <= 90 &&
                Math.abs(p.lng) <= 180
            );

        if (!valid) {
            return res.status(400).json({
                error: "Provide exactly two valid locations"
            });
        }

        try {
            const routes = await search(locations);

            if (!routes.length) {
                return res.status(422).json({
                    error: "No road route found"
                });
            }

            const fastest = routes.reduce((a, b) =>
                a.durationSeconds <= b.durationSeconds ? a : b
            );

            const shortest = routes.reduce((a, b) =>
                a.distanceMeters <= b.distanceMeters ? a : b
            );

            res.json({
                success: true,
                data: {
                    routes,
                    routeCount: routes.length,
                    fastestRouteId: fastest.id,
                    shortestRouteId: shortest.id,
                    alternativeAvailable: routes.length > 1
                }
            });
        } catch (error) {
            res.status(502).json({
                error: "Alternative routing service unavailable"
            });
        }
    });

    return router;
}

module.exports = createAlternativesRouter;
