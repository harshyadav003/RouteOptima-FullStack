const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("./authenticatedRequest");

const createApp = require("../server/app");
const getAlternatives = require("../server/roadAlternatives");

const locations = [
    { name: "Source", lat: 28.64, lng: 77.22 },
    { name: "Destination", lat: 28.63, lng: 77.24 }
];

const routes = [
    {
        id: 1,
        distanceMeters: 4000,
        durationSeconds: 600
    },
    {
        id: 2,
        distanceMeters: 5000,
        durationSeconds: 400
    }
];

function optimize(search, points = locations) {
    return request(
        createApp(undefined, undefined, search)
    )
    .post("/api/routes/alternatives")
    .send({ locations: points });
}

test("Alternative routes ranked correctly", async () => {
    const response = await optimize(async () => routes);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.routeCount, 2);
    assert.equal(response.body.data.fastestRouteId, 2);
    assert.equal(response.body.data.shortestRouteId, 1);
});

test("Single available route is reported honestly", async () => {
    const response = await optimize(async () => [routes[0]]);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.routeCount, 1);
    assert.equal(response.body.data.alternativeAvailable, false);
});

test("Invalid alternative route request rejected", async () => {
    const response = await optimize(async () => routes, []);

    assert.equal(response.status, 400);
});

test("Alternative provider failure handled", async () => {
    const response = await optimize(async () => {
        throw new Error("Unavailable");
    });

    assert.equal(response.status, 502);
});

test("Unavailable road route handled", async () => {
    const response = await optimize(async () => []);

    assert.equal(response.status, 422);
});

test("Duplicate route geometry removed", async () => {
    const route = {
        distance: 4000,
        duration: 600,
        geometry: {
            type: "LineString",
            coordinates: [[77.22,28.64],[77.24,28.63]]
        }
    };

    const result = await getAlternatives(
        locations,
        async () => ({
            ok: true,
            json: async () => ({
                code: "Ok",
                routes: [route, route]
            })
        })
    );

    assert.equal(result.length, 1);
});

test("Provider NoRoute response handled", async () => {
    const result = await getAlternatives(
        locations,
        async () => ({
            ok: false,
            json: async () => ({ code: "NoRoute" })
        })
    );

    assert.deepEqual(result, []);
});

