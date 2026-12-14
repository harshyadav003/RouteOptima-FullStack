const test = require("node:test");
const assert = require("node:assert/strict");
const planRoute = require("../engine/planRoute");

test("Better optimized route is selected", () => {
    const matrix = [
        [0,8,3,10,6],
        [8,0,9,5,7],
        [3,9,0,8,4],
        [10,5,8,0,4],
        [6,7,4,4,0]
    ];

    const result = planRoute(matrix);

    assert.equal(result.originalDistance, 35);
    assert.equal(result.totalDistance, 24);
});

test("Original route retained when optimization is worse", () => {
    const matrix = [
        [0,10,8,2,8],
        [19,0,3,3,16],
        [3,18,0,5,5],
        [16,18,6,0,9],
        [17,20,14,7,0]
    ];

    const result = planRoute(matrix);

    assert.equal(result.originalDistance, 44);
    assert.equal(result.twoOptDistance, 52);
    assert.equal(result.totalDistance, 44);
    assert.equal(result.selectedAlgorithm, "Original Route");
    assert.equal(result.savingsPercentage, 0);
});

test("Zero distance handled correctly", () => {
    const result = planRoute([[0]]);

    assert.equal(result.totalDistance, 0);
    assert.equal(result.savingsPercentage, 0);
});
