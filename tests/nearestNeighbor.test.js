const test = require("node:test");
const assert = require("node:assert/strict");

const nearestNeighbor = require("../engine/nearestNeighbor");
const { distanceMatrix } = require("../engine/distanceMatrix");

test("Correct delivery sequence", () => {
    const result = nearestNeighbor(distanceMatrix);
    assert.deepEqual(result.route, [0, 2, 4, 3, 1, 0]);
});

test("Correct total distance", () => {
    const result = nearestNeighbor(distanceMatrix);
    assert.equal(result.totalDistance, 24);
});

test("Every delivery visited exactly once", () => {
    const result = nearestNeighbor(distanceMatrix);
    const deliveries = result.route.slice(1, -1);

    assert.deepEqual(deliveries.sort(), [1, 2, 3, 4]);
});

test("Route starts and ends at warehouse", () => {
    const result = nearestNeighbor(distanceMatrix);

    assert.equal(result.route[0], 0);
    assert.equal(result.route.at(-1), 0);
});

test("Single location handling", () => {
    const result = nearestNeighbor([[0]]);

    assert.deepEqual(result.route, [0, 0]);
    assert.equal(result.totalDistance, 0);
});

test("Different directional distances", () => {
    const matrix = [
        [0, 2, 9],
        [7, 0, 3],
        [4, 8, 0]
    ];

    const result = nearestNeighbor(matrix);

    assert.deepEqual(result.route, [0, 1, 2, 0]);
    assert.equal(result.totalDistance, 9);
});
