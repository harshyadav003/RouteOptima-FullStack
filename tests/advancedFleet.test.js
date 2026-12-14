const test = require("node:test");
const assert = require("node:assert/strict");

const advancedFleet = require("../engine/advancedFleetPlanner");
const planFleet = require("../engine/fleetPlanner");
const { routeDistance } = require("../engine/routeUtils");

const demands = [0,6,5,3,2,2,2];

const matrix = demands.map((_,i) =>
    demands.map((_,j) => i === j ? 0 : 1)
);

const vehicles = [
    { id: "V1", capacity: 10 },
    { id: "V2", capacity: 10 }
];

test("Backtracking recovers failed greedy allocation", () => {
    const old = planFleet(matrix, demands, vehicles);
    const result = advancedFleet(matrix, demands, vehicles);

    assert.equal(old.complete, false);
    assert.equal(result.complete, true);
    assert.equal(result.capacitySearch, "found");
    assert.deepEqual(result.unassigned, []);
});

test("All orders preserved without overloading", () => {
    const result = advancedFleet(matrix, demands, vehicles);

    const stops = result.routes.flatMap(v => {
        assert.ok(v.load <= v.capacity);
        assert.equal(v.route[0], 0);
        assert.equal(v.route.at(-1), 0);

        assert.equal(
            v.load,
            v.route.slice(1,-1).reduce(
                (sum,i) => sum + demands[i], 0
            )
        );

        return v.route.slice(1,-1);
    });

    assert.deepEqual(
        stops.sort((a,b) => a-b),
        [1,2,3,4,5,6]
    );
});

test("Complete baseline routes never become worse", () => {
    const m = [
        [0,12,5,24],
        [7,0,9,15],
        [1,8,0,20],
        [15,29,1,0]
    ];

    const d = [0,1,1,1];
    const v = [{ id: "V1", capacity: 3 }];

    const old = planFleet(m,d,v);
    const result = advancedFleet(m,d,v);

    assert.equal(result.complete,true);
    assert.equal(result.totalDistance,29);

    assert.ok(
        result.totalDistance <= old.totalDistance
    );
});

test("Impossible capacity reported correctly", () => {
    const result = advancedFleet(
        [[0,1],[1,0]],
        [0,20],
        vehicles
    );

    assert.equal(result.complete,false);
    assert.equal(result.capacitySearch,"infeasible");
});

test("Search budget exhaustion is not called impossible", () => {
    const result = advancedFleet(
        matrix, demands, vehicles, 1
    );

    assert.equal(result.capacitySearch,"limit-reached");
    assert.equal(result.complete,false);
});

test("Fleet distances remain consistent", () => {
    const result = advancedFleet(matrix,demands,vehicles);

    const distance = result.routes.reduce((sum,v) => {
        assert.equal(
            v.totalDistance,
            routeDistance(matrix,v.route)
        );

        return sum + v.totalDistance;
    },0);

    assert.equal(result.totalDistance,distance);
});
