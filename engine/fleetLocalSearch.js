const advancedFleet = require("./advancedFleetPlanner");
const { routeDistance } = require("./routeUtils");

function improveFleet(matrix, demands, baseline) {

    let routes = baseline.routes.map(v => ({
        ...v,
        route: [...v.route]
    }));

    let moves = 0;

    for (let pass = 0; pass < 12; pass++) {

        let best = null;
        let bestGain = 0;

        function evaluate(i, j, a, b, loadA, loadB) {

            if (
                loadA > routes[i].capacity ||
                loadB > routes[j].capacity
            ) return;

            const costA = routeDistance(matrix, a);
            const costB = routeDistance(matrix, b);

            const gain =
                routes[i].totalDistance +
                routes[j].totalDistance -
                costA - costB;

            if (gain > bestGain + 1e-9) {
                bestGain = gain;

                best = {
                    i, j, a, b,
                    loadA, loadB,
                    costA, costB
                };
            }
        }

        for (let i = 0; i < routes.length; i++) {
            for (let j = 0; j < routes.length; j++) {

                if (i === j) continue;

                const A = routes[i];
                const B = routes[j];

                for (
                    let x = 1;
                    x < A.route.length - 1;
                    x++
                ) {

                    const stopA = A.route[x];

                    // Relocate between vehicles
                    for (
                        let y = 1;
                        y < B.route.length;
                        y++
                    ) {
                        const a = [...A.route];
                        const b = [...B.route];

                        a.splice(x, 1);
                        b.splice(y, 0, stopA);

                        evaluate(
                            i, j, a, b,
                            A.load - demands[stopA],
                            B.load + demands[stopA]
                        );
                    }

                    // Swap deliveries
                    if (i < j) {
                        for (
                            let y = 1;
                            y < B.route.length - 1;
                            y++
                        ) {

                            const stopB = B.route[y];

                            const a = [...A.route];
                            const b = [...B.route];

                            a[x] = stopB;
                            b[y] = stopA;

                            evaluate(
                                i, j, a, b,
                                A.load - demands[stopA]
                                    + demands[stopB],
                                B.load - demands[stopB]
                                    + demands[stopA]
                            );
                        }
                    }
                }
            }
        }

        if (!best) break;

        routes[best.i] = {
            ...routes[best.i],
            route: best.a,
            load: best.loadA,
            totalDistance: best.costA
        };

        routes[best.j] = {
            ...routes[best.j],
            route: best.b,
            load: best.loadB,
            totalDistance: best.costB
        };

        moves++;
    }

    const totalDistance = routes.reduce(
        (sum,v) => sum + v.totalDistance, 0
    );

    return {
        ...baseline,
        routes,
        totalDistance,
        interVehicleMoves: moves,
        preLocalSearchDistance: baseline.totalDistance,

        interVehicleSavingsPercentage:
            baseline.totalDistance > 0
                ? (baseline.totalDistance - totalDistance)
                    / baseline.totalDistance * 100
                : 0
    };
}

function optimizeFleet(matrix, demands, vehicles) {

    const baseline = advancedFleet(
        matrix, demands, vehicles
    );

    return improveFleet(matrix, demands, baseline);
}

module.exports = optimizeFleet;
module.exports.improveFleet = improveFleet;
