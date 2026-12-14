const exactPlan = require("./exactPlanner");
const strongPlanner = require("./strongPlanner");

const {
    validateMatrix,
    routeDistance
} = require("./routeUtils");

function replanRoute(matrix, options) {

    const {
        current,
        deliveries,
        completed = [],
        depot = 0,
        returnToDepot = true
    } = options;

    validateMatrix(matrix, current);

    const validIndex = i =>
        Number.isInteger(i) &&
        i >= 0 &&
        i < matrix.length;

    if (
        !validIndex(depot) ||
        typeof returnToDepot !== "boolean" ||
        !Array.isArray(deliveries) ||
        !Array.isArray(completed) ||
        deliveries.length > 24 ||
        !deliveries.every(validIndex) ||
        !completed.every(validIndex) ||
        deliveries.includes(depot) ||
        new Set(deliveries).size !== deliveries.length ||
        new Set(completed).size !== completed.length ||
        !completed.every(i=>deliveries.includes(i))
    ) {
        throw new Error("Invalid replanning constraints");
    }

    const finished = new Set(completed);

    const remaining = deliveries.filter(
        i=>!finished.has(i)
    );

    if (remaining.includes(current)) {
        throw new Error(
            "Current location cannot be a pending stop"
        );
    }

    function result(route, algorithm, verified) {
        return {
            route,
            completed:[...completed],
            remaining,
            completedCount:completed.length,
            remainingCount:remaining.length,
            totalCost:routeDistance(matrix,route),
            selectedAlgorithm:algorithm,
            optimalityVerified:verified,
            returnToDepot
        };
    }

    if (!remaining.length) {

        const route =
            returnToDepot && current !== depot
                ? [current,depot]
                : [current];

        return result(route,"Direct route",true);
    }

    const nodes = [current,...remaining];

    const costs = nodes.map((a,i)=>
        nodes.map((b,j)=>{

            if (i === j) return 0;

            if (j === 0) {
                return returnToDepot
                    ? matrix[a][depot]
                    : 0;
            }

            return matrix[a][b];
        })
    );

    const verified = remaining.length <= 15;

    const optimized = verified
        ? exactPlan(costs,true)
        : strongPlanner(costs);

    const route = optimized.route
        .slice(0,-1)
        .map(i=>nodes[i]);

    if (returnToDepot) {
        route.push(depot);
    }

    return result(
        route,
        verified
            ? "Held-Karp Dynamic Replanning"
            : "Multi-start Dynamic Replanning",
        verified
    );
}

module.exports = replanRoute;
