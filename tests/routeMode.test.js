const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("./authenticatedRequest");
const createApp = require("../server/app");

const locations = [
    { name: "Depot", lat: 28.64, lng: 77.22 },
    { name: "Destination", lat: 28.63, lng: 77.24 }
];

const mockMatrix = async () => ({
    distances: [[0,4000],[5000,0]],
    durations: [[0,600],[700,0]]
});

test("One-way route excludes return journey", async () => {
    const response = await request(createApp(mockMatrix))
        .post("/api/routes/optimize")
        .send({
            locations,
            returnToDepot: false
        });

    assert.equal(response.status, 200);

    const r = response.body.data;

    assert.deepEqual(r.route, [0,1]);
    assert.equal(r.totalDistance, 4000);
    assert.equal(r.travelTimeSeconds, 600);
});

test("Round-trip preserves return journey", async () => {
    const response = await request(createApp(mockMatrix))
        .post("/api/routes/optimize")
        .send({
            locations,
            returnToDepot: true
        });

    assert.equal(response.status, 200);

    const r = response.body.data;

    assert.deepEqual(r.route, [0,1,0]);
    assert.equal(r.totalDistance, 9000);
    assert.equal(r.travelTimeSeconds, 1300);
});

test("Invalid route mode rejected", async () => {
    const response = await request(createApp(mockMatrix))
        .post("/api/routes/optimize")
        .send({
            locations,
            returnToDepot: "false"
        });

    assert.equal(response.status, 400);
});

test("One-way geometry excludes depot return", async () => {
    let receivedStops;

    const mockGeometry = async stops => {
        receivedStops = stops;

        return {
            geometry: {
                type: "LineString",
                coordinates: stops.map(p => [p.lng,p.lat])
            },
            distance: 4000,
            duration: 600
        };
    };

    const response = await request(
        createApp(mockMatrix, mockGeometry)
    )
    .post("/api/routes/optimize")
    .send({
        locations,
        returnToDepot: false,
        includeGeometry: true
    });

    assert.equal(response.status, 200);
    assert.deepEqual(receivedStops, locations);
});

