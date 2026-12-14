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

test("Geometry follows optimized stop order", async () => {
    const mockGeometry = async stops => {
        assert.deepEqual(
            stops.map(s => s.name),
            ["Depot", "B", "A", "Depot"]
        );

        return {
            geometry: {
                type: "LineString",
                coordinates: stops.map(s => [s.lng, s.lat])
            },
            distance: 6,
            duration: 12
        };
    };

    const response = await request(
        createApp(mockMatrix, mockGeometry)
    )
        .post("/api/routes/optimize")
        .send({ locations, includeGeometry: true });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.geometry.type, "LineString");
    assert.equal(response.body.data.roadDistanceMeters, 6);
    assert.equal(response.body.data.geometryWarning, null);
});

test("Geometry failure preserves optimization result", async () => {
    const app = createApp(mockMatrix, async () => {
        throw new Error("Unavailable");
    });

    const response = await request(app)
        .post("/api/routes/optimize")
        .send({ locations, includeGeometry: true });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.totalDistance, 6);
    assert.equal(response.body.data.geometry, null);
    assert.ok(response.body.data.geometryWarning);
});

