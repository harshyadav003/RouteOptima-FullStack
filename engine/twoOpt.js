const nearestNeighbor = require("./nearestNeighbor");
const { routeDistance } = require("./routeUtils");

function twoOpt(matrix, start = 0) {
    const initial = nearestNeighbor(matrix, start);

    let route = initial.route.slice();
    let totalDistance = initial.totalDistance;
    let passes = 0;
    const maxPasses = 50;

    while (passes < maxPasses) {
        let bestRoute = route;
        let bestDistance = totalDistance;

        for (let i = 1; i < route.length - 2; i++) {
            for (let j = i + 1; j < route.length - 1; j++) {

                const candidate = [
                    ...route.slice(0, i),
                    ...route.slice(i, j + 1).reverse(),
                    ...route.slice(j + 1)
                ];

                const distance = routeDistance(matrix, candidate);

                if (distance < bestDistance) {
                    bestRoute = candidate;
                    bestDistance = distance;
                }
            }
        }

        if (bestDistance >= totalDistance) break;

        route = bestRoute;
        totalDistance = bestDistance;
        passes++;
    }

    return { route, totalDistance };
}

module.exports = twoOpt;
