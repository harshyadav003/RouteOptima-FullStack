const getMatrix = require("../server/roadMatrix");
const planFleet = require("./fleetPlanner");
const advancedFleet = require("./advancedFleetPlanner");
const optimizeFleet = require("./fleetLocalSearch");
const { routeDistance } = require("./routeUtils");
const { performance } = require("node:perf_hooks");
const assert = require("node:assert/strict");

function measure(fn) {
    const start = performance.now();
    const result = fn();

    return {
        result,
        ms: performance.now() - start
    };
}

async function benchmark() {

    const locations = Array.from({length:25}, (_,i) => ({
        name: i === 0 ? "Depot" : `Delivery ${i}`,
        lat: 28.605 + Math.floor(i/5)*0.009,
        lng: 77.210 + (i%5)*0.009
    }));

    const { distances } = await getMatrix(locations);

    const rows = [];

    for (const count of [8,15,24]) {

        const matrix = distances
            .slice(0,count+1)
            .map(row => row.slice(0,count+1));

        for (const weighted of [false,true]) {

            const demands = Array.from(
                {length:count+1},
                (_,i) => i === 0 ? 0 :
                    weighted ? 1+(i-1)%4 : 1
            );

            const vehicleCount = count === 8 ? 2 : 3;

            const capacity = Math.ceil(
                demands.reduce((a,b)=>a+b,0)
                / vehicleCount
            );

            const vehicles = Array.from(
                {length:vehicleCount},
                (_,i) => ({
                    id:`V${i+1}`,
                    capacity
                })
            );

            const old = measure(() =>
                planFleet(matrix,demands,vehicles)
            );

            const advanced = measure(() =>
                advancedFleet(matrix,demands,vehicles)
            );

            const optimized = measure(() =>
                optimizeFleet(matrix,demands,vehicles)
            );

            const r = optimized.result;

            assert.ok(
                r.totalDistance <=
                advanced.result.totalDistance + 1e-6
            );

            const assigned = [];

            for (const v of r.routes) {

                assert.ok(v.load <= v.capacity);
                assert.equal(v.route[0],0);
                assert.equal(v.route.at(-1),0);

                const stops = v.route.slice(1,-1);

                assert.equal(
                    v.load,
                    stops.reduce((s,i)=>s+demands[i],0)
                );

                assert.ok(
                    Math.abs(
                        v.totalDistance -
                        routeDistance(matrix,v.route)
                    ) < 1e-6
                );

                assigned.push(...stops);
            }

            assert.deepEqual(
                [...assigned,...r.unassigned]
                    .sort((a,b)=>a-b),
                Array.from({length:count},(_,i)=>i+1)
            );

            assert.ok(
                r.unassigned.length <=
                old.result.unassigned.length
            );

            const comparable =
                old.result.complete && r.complete;

            if (comparable) {
                assert.ok(
                    r.totalDistance <=
                    old.result.totalDistance + 1e-6
                );
            }

            rows.push({
                Orders:count,
                Mode:weighted?"Weight":"Orders",
                Vehicles:vehicleCount,
                OldKm:(old.result.totalDistance/1000).toFixed(2),
                AdvancedKm:
                    (advanced.result.totalDistance/1000).toFixed(2),
                FinalKm:(r.totalDistance/1000).toFixed(2),
                OldUnassigned:old.result.unassigned.length,
                NewUnassigned:r.unassigned.length,
                Savings:comparable && old.result.totalDistance>0
                    ? (
                        (old.result.totalDistance-r.totalDistance)
                        / old.result.totalDistance*100
                    ).toFixed(2)+"%"
                    : "N/A",
                Moves:r.interVehicleMoves,
                TimeMs:optimized.ms.toFixed(2)
            });
        }
    }

    console.table(rows);
    console.log("All fleet benchmark assertions passed.");
}

benchmark().catch(error => {
    console.error("BENCHMARK FAILED:",error.message);
    process.exitCode = 1;
});
