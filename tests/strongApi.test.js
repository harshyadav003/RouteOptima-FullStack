const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("./authenticatedRequest");

const createApp = require("../server/app");
const strongPlanner = require("../engine/strongPlanner");
const planRoute = require("../engine/planRoute");
const { routeDistance } = require("../engine/routeUtils");

const n = 25;

const matrix = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) =>
        i === j ? 0 :
        1 + ((i*17+j*31+i*j*7+n*13)%47)
    )
);

const locations = Array.from({ length: n }, (_, i) => ({
    name: `Location ${i}`,
    lat: 28.60 + i * 0.001,
    lng: 77.20
}));

const app = createApp(async () => ({
    distances: matrix,
    durations: matrix
}));

for (const closed of [false, true]) {

    test(`Advanced API supports closed=${closed}`, async () => {

        const response = await request(app)
            .post("/api/routes/optimize")
            .send({
                locations,
                returnToDepot: closed,
                objective: closed ? "distance" : "duration"
            });

        assert.equal(response.status, 200);

        const r = response.body.data;

        const costs = closed
            ? matrix
            : matrix.map(row =>
                row.map((v,j) => j === 0 ? 0 : v)
            );

        const baseline = planRoute(costs);
        const advanced = strongPlanner(costs);

        assert.equal(
            r.heuristicStrategy,
            "Multi-start + Local Search"
        );

        assert.equal(
            r.objectiveCost,
            advanced.totalDistance
        );

        assert.ok(
            r.objectiveCost <= baseline.totalDistance
        );

        assert.equal(
            routeDistance(matrix, r.route),
            r.totalDistance
        );

        assert.equal(r.optimalityVerified, false);
        assert.equal(r.route.length, closed ? 26 : 25);
        assert.equal(r.route[0], 0);

        assert.deepEqual(
            r.route.slice(1, closed ? -1 : undefined)
                .sort((a,b) => a-b),
            Array.from({length: 24}, (_,i) => i+1)
        );

        if (closed) assert.equal(r.route.at(-1), 0);
    });
}

