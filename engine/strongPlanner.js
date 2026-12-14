const planRoute = require("./planRoute");
const { routeDistance } = require("./routeUtils");

function improveRoute(matrix, initialRoute) {
    let route = [...initialRoute];
    let cost = routeDistance(matrix, route);

    for (let pass = 0; pass < 12; pass++) {
        let bestRoute = route;
        let bestCost = cost;

        function evaluate(candidate) {
            const nextCost = routeDistance(matrix, candidate);

            if (nextCost < bestCost - 1e-9) {
                bestRoute = candidate;
                bestCost = nextCost;
            }
        }

        const last = route.length - 1;

        for (let i = 1; i < last; i++) {
            for (let j = 1; j < last; j++) {
                if (i === j) continue;

                // Relocate
                const moved = [...route];
                const [stop] = moved.splice(i, 1);
                moved.splice(j, 0, stop);
                evaluate(moved);

                if (i < j) {
                    // Swap
                    const swapped = [...route];
                    [swapped[i], swapped[j]] =
                        [swapped[j], swapped[i]];
                    evaluate(swapped);

                    // 2-opt
                    const reversed = [
                        ...route.slice(0, i),
                        ...route.slice(i, j + 1).reverse(),
                        ...route.slice(j + 1)
                    ];

                    evaluate(reversed);
                }
            }
        }

        if (bestCost >= cost - 1e-9) break;

        route = bestRoute;
        cost = bestCost;
    }

    return { route, cost };
}

function strongPlanner(matrix) {
    const baseline = planRoute(matrix);
    const n = matrix.length;

    let best = {
        route: baseline.route,
        cost: baseline.totalDistance
    };

    function consider(route) {
        const candidate = improveRoute(matrix, route);

        if (candidate.cost < best.cost - 1e-9) {
            best = candidate;
        }
    }

    consider(baseline.route);

    // Explore every possible first delivery.
    for (let first = 1; first < n; first++) {
        const visited = new Set([0, first]);
        const route = [0, first];

        let current = first;

        while (visited.size < n) {
            let next = -1;
            let minimum = Infinity;

            for (let j = 1; j < n; j++) {
                if (!visited.has(j) &&
                    matrix[current][j] < minimum) {

                    minimum = matrix[current][j];
                    next = j;
                }
            }

            route.push(next);
            visited.add(next);
            current = next;
        }

        route.push(0);
        consider(route);
    }

    return {
        ...baseline,
        route: best.route,
        totalDistance: best.cost,
        baselineDistance: baseline.totalDistance,

        selectedAlgorithm:
            best.cost < baseline.totalDistance
                ? "Multi-start + Local Search"
                : baseline.selectedAlgorithm,

        savingsPercentage:
            baseline.originalDistance > 0
                ? (baseline.originalDistance - best.cost)
                    / baseline.originalDistance * 100
                : 0
    };
}

module.exports = strongPlanner;
