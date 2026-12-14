const test = require("node:test");
const assert = require("node:assert/strict");
const planFleet = require("../engine/fleetPlanner");

const matrix = [
    [0,8,3,10,6],
    [8,0,9,5,7],
    [3,9,0,8,4],
    [10,5,8,0,4],
    [6,7,4,4,0]
];

const demands = [0,20,10,20,10];

const vehicles = [
    { id: "V1", capacity: 40 },
    { id: "V2", capacity: 30 }
];

test("Fleet assigns all orders", () => {
    const r = planFleet(matrix, demands, vehicles);

    assert.equal(r.complete, true);
    assert.deepEqual(r.unassigned, []);
    assert.equal(r.totalDistance, 36);
});

test("No overloaded vehicles or duplicate stops", () => {
    const r = planFleet(matrix, demands, vehicles);

    const stops = r.routes.flatMap(v => {
        assert.equal(v.route[0], 0);
        assert.equal(v.route.at(-1), 0);
        assert.ok(v.load <= v.capacity);

        assert.equal(
            v.load,
            v.route.slice(1,-1).reduce(
                (sum,i) => sum + demands[i], 0
            )
        );

        return v.route.slice(1,-1);
    });

    assert.deepEqual(stops.sort((a,b) => a-b), [1,2,3,4]);
});

test("Insufficient capacity reports unassigned orders", () => {
    const r = planFleet(matrix, demands, [
        { id: "V1", capacity: 30 }
    ]);

    assert.equal(r.complete, false);
    assert.deepEqual(r.unassigned, [3,4]);
});

test("Directional distances respected", () => {
    const r = planFleet(
        [[0,2,9],[7,0,3],[4,8,0]],
        [0,1,1],
        [{ id: "V1", capacity: 2 }]
    );

    assert.deepEqual(r.routes[0].route, [0,1,2,0]);
    assert.equal(r.totalDistance, 9);
});

test("Empty delivery list is valid", () => {
    const r = planFleet([[0]], [0], vehicles);

    assert.equal(r.totalDistance, 0);
    assert.equal(r.complete, true);
});

test("Invalid fleet inputs rejected", () => {
    assert.throws(() =>
        planFleet(matrix, [0,1], vehicles)
    );

    assert.throws(() =>
        planFleet(matrix, demands, [])
    );

    assert.throws(() =>
        planFleet(matrix, demands, [
            { id: "V1", capacity: 0 }
        ])
    );

    assert.throws(() =>
        planFleet(matrix, demands, [
            vehicles[0], vehicles[0]
        ])
    );
});

test("Greedy allocation failure is reported", () => {
    const d = [0,6,5,3,2,2,2];

    const m = d.map((_,i) =>
        d.map((_,j) => i === j ? 0 : 1)
    );

    const r = planFleet(m, d, [
        { id: "V1", capacity: 10 },
        { id: "V2", capacity: 10 }
    ]);

    assert.equal(r.complete, false);
    assert.equal(r.unassigned.length, 1);
});
