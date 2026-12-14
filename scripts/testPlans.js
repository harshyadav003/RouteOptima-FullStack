const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const mongoose = require("mongoose");

const connectDB = require("../server/config/db");
const User = require("../server/models/User");
const RoutePlan = require("../server/models/RoutePlan");

const base = "http://127.0.0.1:5000/api";
const users = [];

async function call(path, method="GET", body, token) {

    const headers = {
        "Content-Type":"application/json"
    };

    if(token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(base+path,{
        method,
        headers,
        body:body ? JSON.stringify(body) : undefined
    });

    return {
        status:response.status,
        data:await response.json()
    };
}

async function register(name) {

    const response = await call("/auth/register","POST",{ accountType: "business",
        name,
        email:`test-${randomBytes(8).toString("hex")}@example.com`,
        password:randomBytes(24).toString("hex")
    });

    assert.equal(response.status,201);

    users.push(response.data.user.id);

    return response.data.token;
}

async function run() {

    try {

        const ownerA = await register("Test Owner A");
        const ownerB = await register("Test Owner B");

        console.log("PASS: Two independent owners created");

        const saved = await call("/plans","POST",{
            title:"Test Delivery Plan",
            mode:"single",
            input:{locations:["Depot","A","B"]},
            result:{
                route:[0,1,2,0],
                totalDistance:5000
            }
        },ownerA);

        assert.equal(saved.status,201);

        const id = saved.data.data._id;

        console.log("PASS: Route plan saved");

        const own = await call(
            `/plans/${id}`,"GET",null,ownerA
        );

        assert.equal(own.status,200);
        assert.equal(own.data.data.result.totalDistance,5000);

        console.log("PASS: Owner can retrieve own plan");

        const listA = await call(
            "/plans","GET",null,ownerA
        );

        assert.equal(listA.status,200);
        assert.ok(listA.data.data.some(p=>p._id===id));

        console.log("PASS: Owner plan listing");

        const listB = await call(
            "/plans","GET",null,ownerB
        );

        assert.equal(listB.status,200);
        assert.equal(listB.data.data.length,0);

        console.log("PASS: Cross-user listing blocked");

        const forbiddenRead = await call(
            `/plans/${id}`,"GET",null,ownerB
        );

        assert.equal(forbiddenRead.status,404);

        console.log("PASS: Cross-user read blocked");

        const forbiddenDelete = await call(
            `/plans/${id}`,"DELETE",null,ownerB
        );

        assert.equal(forbiddenDelete.status,404);

        console.log("PASS: Cross-user deletion blocked");

        const anonymous = await call("/plans");

        assert.equal(anonymous.status,401);

        console.log("PASS: Anonymous access blocked");

        const invalid = await call("/plans","POST",{
            title:"",
            mode:"invalid"
        },ownerA);

        assert.equal(invalid.status,400);

        console.log("PASS: Invalid plan rejected");

        const removed = await call(
            `/plans/${id}`,"DELETE",null,ownerA
        );

        assert.equal(removed.status,200);

        const missing = await call(
            `/plans/${id}`,"GET",null,ownerA
        );

        assert.equal(missing.status,404);

        console.log("PASS: Own draft deleted");

        console.log("ALL 10 PLAN MANAGEMENT CHECKS PASSED");

    } catch(error) {

        console.error("PLAN TEST FAILED:",error.message);
        process.exitCode=1;

    } finally {

        try {

            if(users.length) {

                await connectDB();

                await RoutePlan.deleteMany({
                    ownerId:{$in:users}
                });

                await User.deleteMany({
                    _id:{$in:users}
                });

                console.log("Temporary test records removed");
            }

        } finally {

            await mongoose.disconnect();
        }
    }
}

run();

