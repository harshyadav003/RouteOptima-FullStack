const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const request = require("supertest");

const createSearchRouter = require("../server/searchRouter");

function makeApp(search) {
    const app = express();
    app.use(express.json());
    app.use("/search", createSearchRouter(search));
    return app;
}

test("Address search returns coordinates", async () => {
    const app = makeApp(async () => [
        { name: "Public Library", lat: 28.6, lng: 77.2 }
    ]);

    const response = await request(app)
        .post("/search")
        .send({ query: "Public Library" });

    assert.equal(response.status, 200);
    assert.equal(response.body.results.length, 1);
    assert.equal(response.body.results[0].lat, 28.6);
});

test("Invalid search query rejected", async () => {
    const app = makeApp(async () => []);

    const response = await request(app)
        .post("/search")
        .send({ query: "" });

    assert.equal(response.status, 400);
});

test("Repeated search uses cached results", async () => {
    let calls = 0;

    const app = makeApp(async () => {
        calls++;
        return [];
    });

    await request(app).post("/search")
        .send({ query: "Public Library" });

    const response = await request(app).post("/search")
        .send({ query: "Public Library" });

    assert.equal(response.status, 200);
    assert.equal(calls, 1);
});

test("Geocoding failure handled", async () => {
    const app = makeApp(async () => {
        throw new Error("Unavailable");
    });

    const response = await request(app)
        .post("/search")
        .send({ query: "Public Library" });

    assert.equal(response.status, 502);
});

test("Rapid different searches are limited", async () => {
    const app = makeApp(async () => []);

    await request(app).post("/search")
        .send({ query: "Public Library" });

    const response = await request(app).post("/search")
        .send({ query: "Public Museum" });

    assert.equal(response.status, 429);
});
