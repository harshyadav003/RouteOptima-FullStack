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
        [0,8,2],
        [2,0,8],
        [8,2,0]
    ],
    durations: [
        [0,16,4],
        [4,0,16],
        [16,4,0]
    ]
});

const payload = {
    locations,
    demands: [0,2,2],
    vehicles: [
        { id: "V1", capacity: 2 },
        { id: "V2", capacity: 2 }
    ]
};

test("Fleet API assigns all deliveries", async () => {
    const response = await request(createApp(mockMatrix))
        .post("/api/fleet/optimize")
        .send(payload);

    assert.equal(response.status, 200);

    const result = response.body.data;

    assert.equal(result.complete, true);
    assert.equal(result.assignedCount, 2);
    assert.equal(result.vehiclesUsed, 2);
    assert.equal(result.totalDistance, 20);

    for (const v of result.routes) {
        assert.ok(v.load <= v.capacity);
    }
});

test("Invalid fleet request rejected", async () => {
    const response = await request(createApp(mockMatrix))
        .post("/api/fleet/optimize")
        .send({
            ...payload,
            demands: [0,-2,2]
        });

    assert.equal(response.status, 400);
});

test("Unassigned deliveries returned", async () => {
    const response = await request(createApp(mockMatrix))
        .post("/api/fleet/optimize")
        .send({
            ...payload,
            vehicles: [{ id: "V1", capacity: 2 }]
        });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.complete, false);
    assert.equal(response.body.data.unassignedStops.length, 1);
});

test("Fleet routing service failure handled", async () => {
    const app = createApp(async () => {
        throw new Error("Unavailable");
    });

    const response = await request(app)
        .post("/api/fleet/optimize")
        .send(payload);

    assert.equal(response.status, 502);
});

test("Fleet geometry skips unused vehicles", async () => {
    let calls = 0;

    const mockGeometry = async stops => {
        calls++;

        return {
            geometry: {
                type: "LineString",
                coordinates: stops.map(s => [s.lng,s.lat])
            },
            distance: 10,
            duration: 20
        };
    };

    const app = createApp(mockMatrix, mockGeometry);

    const response = await request(app)
        .post("/api/fleet/optimize")
        .send({
            ...payload,
            vehicles: [
                ...payload.vehicles,
                { id: "V3", capacity: 1 }
            ],
            includeGeometry: true
        });

    assert.equal(response.status, 200);
    assert.equal(calls, 2);
    assert.equal(response.body.data.routes[2].active, false);
    assert.equal(response.body.data.routes[2].geometry, null);
});

