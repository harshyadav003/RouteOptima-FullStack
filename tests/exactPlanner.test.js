const test = require("node:test");
const assert = require("node:assert/strict");
const exactPlan = require("../engine/exactPlanner");
const { routeDistance } = require("../engine/routeUtils");

const matrix = [
    [0,1,5],
    [1,0,1],
    [100,1,0]
];

function bruteForce(m, closed) {
    let best = Infinity;

    function visit(route, left) {
        if (!left.length) {
            best = Math.min(
                best,
                routeDistance(
                    m,
                    closed ? [...route, 0] : route
                )
            );
            return;
        }

        for (const i of left) {
            visit(
                [...route, i],
                left.filter(x => x !== i)
            );
        }
    }

    visit(
        [0],
        Array.from(
            { length: m.length - 1 },
            (_, i) => i + 1
        )
    );

    return best;
}

test("One-way excludes return", () => {
    assert.deepEqual(
        exactPlan([[0,5],[9,0]], false),
        { route: [0,1], totalCost: 5 }
    );
});

test("Round-trip includes return", () => {
    assert.deepEqual(
        exactPlan([[0,5],[9,0]]),
        { route: [0,1,0], totalCost: 14 }
    );
});

test("Asymmetric open and closed routes differ", () => {
    assert.deepEqual(
        exactPlan(matrix, false),
        { route: [0,1,2], totalCost: 2 }
    );

    assert.deepEqual(
        exactPlan(matrix, true),
        { route: [0,2,1,0], totalCost: 7 }
    );
});

test("Matches brute force on directed matrices", () => {

    for (let n = 2; n <= 7; n++) {

        const m = Array.from(
            { length: n },
            (_, i) => Array.from(
                { length: n },
                (_, j) => i === j ? 0 :
                    1 + ((i*17+j*31+i*j*7+n*13)%47)
            )
        );

        for (const closed of [true, false]) {

            const r = exactPlan(m, closed);

            assert.equal(
                r.totalCost,
                bruteForce(m, closed)
            );

            assert.equal(
                routeDistance(m, r.route),
                r.totalCost
            );

            assert.deepEqual(
                r.route
                    .slice(1, closed ? -1 : undefined)
                    .sort((a,b) => a-b),
                Array.from(
                    { length: n-1 },
                    (_,i) => i+1
                )
            );
        }
    }
});

test("Depot-only routes", () => {
    assert.deepEqual(
        exactPlan([[0]], false),
        { route: [0], totalCost: 0 }
    );

    assert.deepEqual(
        exactPlan([[0]], true),
        { route: [0,0], totalCost: 0 }
    );
});

test("Zero cost routes", () => {
    assert.equal(
        exactPlan([[0,0],[0,0]]).totalCost,
        0
    );
});

test("Invalid mode and excessive size rejected", () => {

    assert.throws(
        () => exactPlan(matrix, "false"),
        /Invalid route mode/
    );

    const large = Array.from(
        { length: 17 },
        (_,i) => Array.from(
            { length: 17 },
            (_,j) => i === j ? 0 : 1
        )
    );

    assert.throws(
        () => exactPlan(large),
        /at most 15/
    );
});
