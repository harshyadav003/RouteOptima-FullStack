const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("./authenticatedRequest");
const createApp = require("../server/app");

const locations = [
    { name: "Depot", lat: 28.60, lng: 77.20 },
    { name: "A", lat: 28.61, lng: 77.21 },
    { name: "B", lat: 28.62, lng: 77.22 }
];

const mockMatrix = async () => ({
    distances: [
        [0,100,500],
        [500,0,100],
        [100,500,0]
    ],
    durations: [
        [0,50,10],
        [10,0,50],
        [50,10,0]
    ]
});

async function optimize(objective) {
    return request(createApp(mockMatrix))
        .post("/api/routes/optimize")
        .send({
            locations,
            returnToDepot: false,
            objective
        });
}

test("Distance objective minimizes distance", async () => {
    const response = await optimize("distance");

    assert.equal(response.status, 200);

    const r = response.body.data;

    assert.deepEqual(r.route, [0,1,2]);
    assert.equal(r.totalDistance, 200);
    assert.equal(r.travelTimeSeconds, 100);
    assert.equal(r.objectiveUnit, "meters");
});

test("Duration objective minimizes estimated time", async () => {
    const response = await optimize("duration");

    assert.equal(response.status, 200);

    const r = response.body.data;

    assert.deepEqual(r.route, [0,2,1]);
    assert.equal(r.totalDistance, 1000);
    assert.equal(r.travelTimeSeconds, 20);
    assert.equal(r.objectiveCost, 20);
    assert.equal(r.objectiveUnit, "seconds");
    assert.equal(r.optimalityVerified, true);
});

test("Time savings and distance savings remain separate", async () => {
    const response = await optimize("duration");
    const r = response.body.data;

    assert.equal(r.objectiveSavingsPercentage, 80);
    assert.equal(r.savingsPercentage, -400);
});

test("Invalid optimization objective rejected", async () => {
    const response = await optimize("invalid");

    assert.equal(response.status, 400);
});

