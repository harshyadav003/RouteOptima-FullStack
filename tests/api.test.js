const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("./authenticatedRequest");

const createApp = require("../server/app");

const locations = [
    { name: "Depot", lat: 52.51, lng: 13.38 },
    { name: "A", lat: 52.52, lng: 13.39 },
    { name: "B", lat: 52.53, lng: 13.40 }
];

const mockMatrix = async () => ({
    distances: [
        [0, 8, 2],
        [2, 0, 8],
        [8, 2, 0]
    ],
    durations: [
        [0, 16, 4],
        [4, 0, 16],
        [16, 4, 0]
    ]
});

const app = createApp(mockMatrix);

test("Health endpoint works", async () => {
    const response = await request(app)
        .get("/api/health");

    assert.equal(response.status, 200);
    assert.equal(response.body.status, "ok");
});

test("Optimization endpoint works", async () => {
    const response = await request(app)
        .post("/api/routes/optimize")
        .send({ locations });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.deepEqual(response.body.data.route, [0,2,1,0]);
    assert.equal(response.body.data.totalDistance, 6);
    assert.equal(response.body.data.travelTimeSeconds, 12);
});

test("Empty locations rejected", async () => {
    const response = await request(app)
        .post("/api/routes/optimize")
        .send({ locations: [] });

    assert.equal(response.status, 400);
});

test("Invalid coordinates rejected", async () => {
    const response = await request(app)
        .post("/api/routes/optimize")
        .send({
            locations: [
                locations[0],
                { name: "Invalid", lat: 200, lng: 0 }
            ]
        });

    assert.equal(response.status, 400);
});

test("Routing service failure handled", async () => {
    const failedApp = createApp(async () => {
        throw new Error("Service unavailable");
    });

    const response = await request(failedApp)
        .post("/api/routes/optimize")
        .send({ locations });

    assert.equal(response.status, 502);
});

