const nearestNeighbor = require("./nearestNeighbor");
const twoOpt = require("./twoOpt");
const { routeDistance } = require("./routeUtils");

function planRoute(matrix) {
    const greedy = nearestNeighbor(matrix);
    const optimized = twoOpt(matrix);

    const originalRoute = matrix.map((_, i) => i);
    originalRoute.push(0);

    const originalDistance =
        routeDistance(matrix, originalRoute);

    const useOptimized =
        optimized.totalDistance < originalDistance;

    const route = useOptimized
        ? optimized.route
        : originalRoute;

    const totalDistance = useOptimized
        ? optimized.totalDistance
        : originalDistance;

    const savings = originalDistance === 0 ? 0 :
        ((originalDistance - totalDistance) /
        originalDistance) * 100;

    return {
        route,
        totalDistance,
        originalDistance,
        greedyDistance: greedy.totalDistance,
        twoOptDistance: optimized.totalDistance,
        selectedAlgorithm: useOptimized
            ? "Nearest Neighbor + 2-opt"
            : "Original Route",
        savingsPercentage: savings
    };
}

module.exports = planRoute;
