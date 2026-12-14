const test = require("node:test");
const assert = require("node:assert/strict");

const nearestNeighbor = require("../engine/nearestNeighbor");
const twoOpt = require("../engine/twoOpt");
const { distanceMatrix } = require("../engine/distanceMatrix");

test("Already good route remains unchanged", () => {
    assert.equal(twoOpt(distanceMatrix).totalDistance, 24);
});

test("2-opt improves a greedy route", () => {
    const matrix = [
        [0,1,2,2],
        [1,0,1,2],
        [2,1,0,10],
        [2,2,10,0]
    ];

    assert.equal(nearestNeighbor(matrix).totalDistance, 14);
    assert.equal(twoOpt(matrix).totalDistance, 7);
});

test("Directional distances are recalculated correctly", () => {
    const matrix = [
        [0,1,4,8],
        [9,0,1,3],
        [2,2,0,1],
        [10,2,3,0]
    ];

    assert.deepEqual(twoOpt(matrix), {
        route: [0,1,3,2,0],
        totalDistance: 9
    });
});

test("Every stop is preserved with a different start", () => {
    const { route } = twoOpt(distanceMatrix, 2);

    assert.equal(route[0], 2);
    assert.equal(route.at(-1), 2);
    assert.deepEqual(
        route.slice(0,-1).sort((a,b) => a-b),
        [0,1,2,3,4]
    );
});

test("Single location remains valid", () => {
    assert.deepEqual(twoOpt([[0]]), {
        route: [0,0],
        totalDistance: 0
    });
});

test("Invalid matrices are rejected", () => {
    for (const matrix of [
        [],
        [[0,1],[1]],
        [[0,null],[1,0]],
        [[0,-1],[1,0]],
        [[1]]
    ]) {
        assert.throws(() => twoOpt(matrix));
    }
});

test("Invalid starting location is rejected", () => {
    assert.throws(
        () => twoOpt(distanceMatrix, 10),
        /Invalid starting location/
    );
});
