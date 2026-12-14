const createDeliveryRouter = require("./deliveryRouter");
const createDriverRouter = require("./driverRouter");
const createDispatchRouter = require("./dispatchRouter");
const createOrderRouter = require("./orderRouter");
const createVehicleRouter = require("./vehicleRouter");
const createPlanRouter = require("./planRouter");
const createAuthRouter = require("./authRouter");
const createReplanRouter = require("./replanRouter");
const createTimeWindowRouter = require("./timeWindowRouter");
const strongPlanner = require("../engine/strongPlanner");
const createAlternativesRouter = require("./alternativesRouter");
const exactPlan = require("../engine/exactPlanner");
const express = require("express");
const cookieParser = require("cookie-parser");
const csrfProtection = require("./middleware/csrf");
const helmet = require("helmet");
const { requireAuth } = require("./middleware/auth");
const cors = require("cors");
const { rateLimit } = require("express-rate-limit");
const createFleetRouter = require("./fleetRouter");
const createSearchRouter = require("./searchRouter");
const getRoadMatrix = require("./roadMatrix");
const getRoadGeometry = require("./roadGeometry");
const planRoute = require("../engine/planRoute");
const { routeDistance } = require("../engine/routeUtils");

function createApp(getMatrix = getRoadMatrix, getGeometry = getRoadGeometry, getAlternatives) {
    const app = express();

    app.disable("x-powered-by");

    if(process.env.NODE_ENV === "production"){
        app.set("trust proxy", 1);
    }

    app.use(helmet());
    app.use(cookieParser());

    const allowedOrigins = (
        process.env.CLIENT_ORIGIN || "http://localhost:5173"
    ).split(",").map(origin=>origin.trim());

    app.use(cors({
        origin(origin,callback){
            callback(null,!origin || allowedOrigins.includes(origin));
        },
        credentials:true,
        methods:["GET","POST","PATCH","DELETE","OPTIONS"],
        allowedHeaders:["Content-Type","Authorization","X-CSRF-Token","X-Requested-With"]
    }));
    app.use(express.json({ limit: "32kb" }));
    app.use("/api", csrfProtection);

    const routingLimiter = rateLimit({
        windowMs: 60 * 1000,
        limit: 30,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        message: {
            error:"Too many routing requests. Try again shortly."
        }
    });

    app.use(
        ["/api/routes", "/api/fleet", "/api/locations"],
        routingLimiter,
        requireAuth
    );
    app.use("/api/locations/search", createSearchRouter());

    app.use("/api/fleet", createFleetRouter(getMatrix, getGeometry));

    app.use("/api/routes/alternatives", createAlternativesRouter(getAlternatives));

    app.use("/api/fleet/time-windows", createTimeWindowRouter(getMatrix, getGeometry));

    app.use("/api/routes/replan", createReplanRouter(getMatrix, getGeometry));

    app.use("/api/auth", createAuthRouter());

    app.use("/api/plans", createPlanRouter());

    app.use("/api/orders", createOrderRouter());
    app.use("/api/vehicles", createVehicleRouter());

    app.use("/api/dispatch", createDispatchRouter(getMatrix));

    app.use("/api/drivers", createDriverRouter());

    app.use("/api/deliveries", createDeliveryRouter());

    app.get("/api/health", (req, res) => {
        res.json({
            status: "ok",
            service: "RouteOptima"
        });
    });

    app.post("/api/routes/optimize", async (req, res) => {
        const locations = req.body?.locations;
        const objective = req.body?.objective ?? "distance";

        if (!["distance", "duration"].includes(objective)) {
            return res.status(400).json({
                error: "Invalid optimization objective"
            });
        }

        const returnToDepot = req.body?.returnToDepot ?? true;

        if (typeof returnToDepot !== "boolean") {
            return res.status(400).json({
                error: "Invalid route mode"
            });
        }

        if (!Array.isArray(locations) ||
            locations.length < 2 ||
            locations.length > 25) {
            return res.status(400).json({
                error: "Provide 2 to 25 locations"
            });
        }

        const valid = locations.every(point =>
            point &&
            typeof point.name === "string" &&
            point.name.trim().length > 0 &&
            point.name.length <= 100 &&
            Number.isFinite(point.lat) &&
            Number.isFinite(point.lng) &&
            Math.abs(point.lat) <= 90 &&
            Math.abs(point.lng) <= 180
        );

        if (!valid) {
            return res.status(400).json({
                error: "Invalid location data"
            });
        }

        let matrix;

        try {
            matrix = await getMatrix(locations);
        } catch (error) {
            return res.status(502).json({
                error: "Road routing service unavailable or route unreachable"
            });
        }

        try {
            const { distances, durations } = matrix;
            const costMatrix = objective === "duration"
                ? durations
                : distances;

            const optimizationMatrix = returnToDepot
                ? costMatrix
                : costMatrix.map(row =>
                    row.map((value, index) =>
                        index === 0 ? 0 : value
                    )
                );

            const useAdvanced = locations.length - 1 > 15;

            const result = useAdvanced
                ? strongPlanner(optimizationMatrix)
                : planRoute(optimizationMatrix);

            result.heuristicStrategy = useAdvanced
                ? "Multi-start + Local Search"
                : "Nearest Neighbor + 2-opt";

            result.baselineCost =
                result.baselineDistance ?? result.totalDistance;

            delete result.baselineDistance;

            if (!returnToDepot) {
                result.route = result.route.slice(0, -1);
            }

            result.objective = objective;
            result.objectiveUnit =
                objective === "duration" ? "seconds" : "meters";

            result.heuristicCost = result.totalDistance;
            result.heuristicDistance =
                routeDistance(distances, result.route);

            result.greedyCost = result.greedyDistance;
            result.twoOptCost = result.twoOptDistance;

            result.optimalityVerified = false;
            result.heuristicGapPercentage = null;
            result.solver = "Heuristic";

            if (locations.length - 1 <= 15) {

                const exact = exactPlan(
                    costMatrix,
                    returnToDepot
                );

                result.optimalityVerified = true;
                result.solver = "Held-Karp exact verification";

                result.heuristicGapPercentage =
                    exact.totalCost > 0
                    ? (result.heuristicCost - exact.totalCost)
                        / exact.totalCost * 100
                    : result.heuristicCost === 0 ? 0 : null;

                if (exact.totalCost < result.heuristicCost) {
                    result.route = exact.route;
                    result.selectedAlgorithm = "Held-Karp DP";
                }
            }

            if (locations.length === 2) {
                result.selectedAlgorithm = "Direct road route";
            }

            const originalRoute = locations.map((_, i) => i);

            if (returnToDepot) {
                originalRoute.push(0);
            }

            result.originalCost =
                routeDistance(costMatrix, originalRoute);

            result.objectiveCost =
                routeDistance(costMatrix, result.route);

            result.objectiveSavingsPercentage =
                result.originalCost > 0
                ? (result.originalCost - result.objectiveCost)
                    / result.originalCost * 100
                : 0;

            result.originalDistance =
                routeDistance(distances, originalRoute);

            result.totalDistance =
                routeDistance(distances, result.route);

            result.savingsPercentage =
                result.originalDistance > 0
                ? (result.originalDistance - result.totalDistance)
                    / result.originalDistance * 100
                : 0;

            if (objective === "duration") {
                result.greedyDistance = null;
                result.twoOptDistance = null;
            }

let road = null;
            let geometryWarning = null;

            if (req.body.includeGeometry === true) {
                try {
                    road = await getGeometry(
                        result.route.map(i => locations[i])
                    );
                } catch (error) {
                    geometryWarning =
                        "Route calculated, but road geometry unavailable";
                }
            }

            const travelTime =
                routeDistance(durations, result.route);

            res.json({
                success: true,
                data: {
                    ...result, returnToDepot,
                    travelTimeSeconds: travelTime,
                    deliveryCount: locations.length - 1,
                    stops: result.route.map(i => locations[i]),
                    distanceUnit: "meters",
                    geometry: road?.geometry ?? null,
                    roadDistanceMeters: road?.distance ?? null,
                    roadDurationSeconds: road?.duration ?? null,
                    geometryWarning
                }
            });
        } catch (error) {
            res.status(500).json({
                error: "Route optimization failed"
            });
        }
    });

    app.use((error, req, res, next) => {
        if (error.type === "entity.parse.failed") {
            return res.status(400).json({
                error: "Invalid JSON"
            });
        }

        if (error.type === "entity.too.large") {
            return res.status(413).json({
                error: "Request too large"
            });
        }

        res.status(500).json({
            error: "Internal server error"
        });
    });

    return app;
}

if (require.main === module) {
    createApp().listen(5000, "127.0.0.1", () => {
        console.log("RouteOptima API is running");
        console.log("http://localhost:5000");
    });
}

module.exports = createApp;






















