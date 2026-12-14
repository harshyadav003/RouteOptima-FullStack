const test = require("node:test");
const assert = require("node:assert/strict");

const strongPlanner = require("../engine/strongPlanner");
const planRoute = require("../engine/planRoute");
const exactPlan = require("../engine/exactPlanner");
const { routeDistance } = require("../engine/routeUtils");

const matrix = [
    [0,12,5,24],
    [7,0,9,15],
    [1,8,0,20],
    [15,29,1,0]
];

test("Improved heuristic reaches exact cost on fixture", () => {
    const result = strongPlanner(matrix);

    assert.equal(result.totalDistance, 29);
    assert.equal(result.baselineDistance, 43);
});

test("Never worse than existing heuristic", () => {
    for (let n = 2; n <= 12; n++) {
        const m = Array.from({ length: n }, (_, i) =>
            Array.from({ length: n }, (_, j) =>
                i === j ? 0 :
                1 + ((i*17+j*31+i*j*7+n*13)%47)
            )
        );

        const result = strongPlanner(m);
        const baseline = planRoute(m);

        assert.ok(
            result.totalDistance <= baseline.totalDistance
        );

        assert.equal(
            result.totalDistance,
            routeDistance(m, result.route)
        );

        assert.deepEqual(
            result.route.slice(1, -1).sort((a,b) => a-b),
            Array.from({ length: n-1 }, (_,i) => i+1)
        );

        assert.equal(result.route[0], 0);
        assert.equal(result.route.at(-1), 0);
    }
});

test("Heuristic respects exact lower bound", () => {
    const result = strongPlanner(matrix);
    const exact = exactPlan(matrix);

    assert.ok(result.totalDistance >= exact.totalCost);
});

test("Open route optimization supported", () => {
    const m = matrix.map(row =>
        row.map((v,j) => j === 0 ? 0 : v)
    );

    const result = strongPlanner(m);
    const route = result.route.slice(0, -1);

    assert.equal(
        result.totalDistance,
        routeDistance(matrix, route)
    );

    assert.ok(
        result.totalDistance >=
        exactPlan(matrix, false).totalCost
    );
});

test("Single location handled correctly", () => {
    const result = strongPlanner([[0]]);

    assert.equal(result.totalDistance, 0);
});

test("Invalid matrix rejected", () => {
    assert.throws(() => strongPlanner([[0,1]]));
});
