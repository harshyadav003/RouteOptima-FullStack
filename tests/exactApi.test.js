const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("./authenticatedRequest");
const createApp = require("../server/app");

const matrix = [
    [0,12,5,24],
    [7,0,9,15],
    [1,8,0,20],
    [15,29,1,0]
];

function makeLocations(n) {
    return Array.from({ length: n }, (_, i) => ({
        name: `Location ${i}`,
        lat: 28.60 + i * 0.001,
        lng: 77.20
    }));
}

const mockMatrix = async () => ({
    distances: matrix,
    durations: matrix
});

test("Exact API improves a suboptimal heuristic", async () => {
    const response = await request(createApp(mockMatrix))
        .post("/api/routes/optimize")
        .send({
            locations: makeLocations(4),
            returnToDepot: true
        });

    assert.equal(response.status, 200);

    const r = response.body.data;

    assert.equal(r.heuristicDistance, 43);
    assert.equal(r.totalDistance, 29);
    assert.deepEqual(r.route, [0,1,3,2,0]);
    assert.equal(r.optimalityVerified, true);
});

test("Exact API supports open routes", async () => {
    const response = await request(createApp(mockMatrix))
        .post("/api/routes/optimize")
        .send({
            locations: makeLocations(4),
            returnToDepot: false
        });

    assert.equal(response.status, 200);

    const r = response.body.data;

    assert.equal(r.totalDistance, 28);
    assert.equal(r.route.length, 4);
    assert.notEqual(r.route.at(-1), 0);
    assert.equal(r.optimalityVerified, true);
});

test("Large routes use heuristic fallback", async () => {
    const m = Array.from({ length: 17 }, (_, i) =>
        Array.from({ length: 17 }, (_, j) =>
            i === j ? 0 : 1
        )
    );

    const app = createApp(async () => ({
        distances: m,
        durations: m
    }));

    const response = await request(app)
        .post("/api/routes/optimize")
        .send({
            locations: makeLocations(17),
            returnToDepot: false
        });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.totalDistance, 16);
    assert.equal(response.body.data.optimalityVerified, false);
    assert.equal(response.body.data.solver, "Heuristic");
});

