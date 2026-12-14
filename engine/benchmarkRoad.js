const getMatrix = require("../server/roadMatrix");
const planRoute = require("./planRoute");
const strongPlanner = require("./strongPlanner");
const exactPlan = require("./exactPlanner");
const { routeDistance } = require("./routeUtils");
const { performance } = require("node:perf_hooks");
const assert = require("node:assert/strict");

function createLocations(lat, lng) {
    return Array.from({ length: 25 }, (_, i) => ({
        name: i === 0 ? "Depot" : `Test Point ${i}`,
        lat: lat + Math.floor(i / 5) * 0.009,
        lng: lng + (i % 5) * 0.009
    }));
}

function measure(fn) {
    const times = [];
    let result;

    for (let i = 0; i < 3; i++) {
        const start = performance.now();
        result = fn();
        times.push(performance.now() - start);
    }

    times.sort((a,b) => a-b);

    return {
        result,
        ms: times[1]
    };
}

function gap(cost, optimal) {
    if (optimal === 0) {
        return cost === 0 ? "0.00%" : "N/A";
    }

    return ((cost - optimal) / optimal * 100)
        .toFixed(2) + "%";
}

async function benchmark() {
    const cities = [
        {
            name: "Berlin",
            lat: 52.505,
            lng: 13.370
        },
        {
            name: "Delhi",
            lat: 28.605,
            lng: 77.210
        }
    ];

    const rows = [];

    for (const city of cities) {

        console.log(`Fetching road matrix: ${city.name}`);

        const locations = createLocations(
            city.lat,
            city.lng
        );

        const matrix = await getMatrix(locations);

        for (const deliveries of [5, 10, 15, 24]) {

            const size = deliveries + 1;

            for (const objective of ["distance", "duration"]) {

                const source = objective === "distance"
                    ? matrix.distances
                    : matrix.durations;

                const m = source.slice(0, size)
                    .map(row => row.slice(0, size));

                for (const closed of [false, true]) {

                    const costs = closed
                        ? m
                        : m.map(row =>
                            row.map((v,j) => j === 0 ? 0 : v)
                        );

                    const old = measure(() =>
                        planRoute(costs)
                    );

                    const advanced = measure(() =>
                        strongPlanner(costs)
                    );

                    const route = closed
                        ? advanced.result.route
                        : advanced.result.route.slice(0, -1);

                    const oldCost = old.result.totalDistance;
                    const newCost = routeDistance(m, route);

                    assert.ok(newCost <= oldCost + 0.000001);

                    assert.equal(route[0], 0);

                    assert.deepEqual(
                        route.slice(1, closed ? -1 : undefined)
                            .sort((a,b) => a-b),
                        Array.from(
                            { length: deliveries },
                            (_,i) => i+1
                        )
                    );

                    if (closed) {
                        assert.equal(route.at(-1), 0);
                    }

                    const exact = deliveries <= 15
                        ? measure(() => exactPlan(m, closed))
                        : null;

                    if (exact) {
                        assert.ok(
                            newCost >=
                            exact.result.totalCost - 0.000001
                        );
                    }

                    rows.push({
                        City: city.name,
                        Stops: deliveries,
                        Mode: closed ? "Closed" : "Open",
                        Objective: objective,
                        OldCost: oldCost.toFixed(2),
                        NewCost: newCost.toFixed(2),
                        OldGap: exact
                            ? gap(oldCost, exact.result.totalCost)
                            : "N/A",
                        NewGap: exact
                            ? gap(newCost, exact.result.totalCost)
                            : "N/A",
                        NewMs: advanced.ms.toFixed(3)
                    });
                }
            }
        }
    }

    console.table(rows);

    console.log("Scenarios tested:", rows.length);
    console.log("All road benchmark assertions passed.");
}

benchmark().catch(error => {
    console.error("BENCHMARK FAILED:", error.message);
    process.exitCode = 1;
});
