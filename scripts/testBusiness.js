const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const mongoose = require("mongoose");

const connectDB = require("../server/config/db");
const User = require("../server/models/User");
const Order = require("../server/models/Order");
const Vehicle = require("../server/models/Vehicle");

const base = "http://127.0.0.1:5000/api";
const users = [];

async function call(path, method="GET", body, token) {

    const headers = {
        "Content-Type":"application/json"
    };

    if(token) headers.Authorization = `Bearer ${token}`;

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

async function register(name){

    const response = await call("/auth/register","POST",{ accountType: "business",
        name,
        email:`test-${randomBytes(8).toString("hex")}@example.com`,
        password:randomBytes(24).toString("hex")
    });

    assert.equal(response.status,201);

    users.push(response.data.user.id);

    return response.data.token;
}

async function run(){

    try{

        const a = await register("Business A");
        const b = await register("Business B");

        const orderInput = {
            customerName:"Test Customer",
            address:"Test Delhi Location",
            lat:28.6139,
            lng:77.2090,
            demand:10,
            priority:"high"
        };

        const order = await call(
            "/orders","POST",orderInput,a
        );

        assert.equal(order.status,201);

        const orderId = order.data.data._id;

        console.log("PASS: Order creation");

        const orders = await call("/orders","GET",null,a);

        assert.equal(orders.status,200);
        assert.ok(orders.data.data.some(o=>o._id===orderId));

        console.log("PASS: Own order listing");

        const hidden = await call("/orders","GET",null,b);

        assert.equal(hidden.status,200);
        assert.equal(hidden.data.data.length,0);

        console.log("PASS: Order data isolation");

        const forbidden = await call(
            `/orders/${orderId}/cancel`,"PATCH",null,b
        );

        assert.equal(forbidden.status,404);

        console.log("PASS: Cross-owner cancellation blocked");

        const cancelled = await call(
            `/orders/${orderId}/cancel`,"PATCH",null,a
        );

        assert.equal(cancelled.status,200);
        assert.equal(cancelled.data.data.status,"cancelled");

        console.log("PASS: Order cancellation");

        const invalid = await call("/orders","POST",{
            ...orderInput,demand:-5
        },a);

        assert.equal(invalid.status,400);

        console.log("PASS: Invalid order rejected");

        const vehicleInput = {
            name:"Delivery Van",
            registrationNumber:"TEST1234",
            type:"van",
            capacity:100
        };

        const vehicle = await call(
            "/vehicles","POST",vehicleInput,a
        );

        assert.equal(vehicle.status,201);

        const vehicleId = vehicle.data.data._id;

        console.log("PASS: Vehicle registration");

        const duplicate = await call(
            "/vehicles","POST",vehicleInput,a
        );

        assert.equal(duplicate.status,409);

        console.log("PASS: Duplicate vehicle prevented");

        const vehicles = await call(
            "/vehicles","GET",null,a
        );

        assert.equal(vehicles.status,200);
        assert.ok(vehicles.data.data.some(v=>v._id===vehicleId));

        console.log("PASS: Own vehicle listing");

        const hiddenVehicles = await call(
            "/vehicles","GET",null,b
        );

        assert.equal(hiddenVehicles.status,200);
        assert.equal(hiddenVehicles.data.data.length,0);

        console.log("PASS: Vehicle data isolation");

        const blocked = await call(
            `/vehicles/${vehicleId}/status`,
            "PATCH",{status:"maintenance"},b
        );

        assert.equal(blocked.status,404);

        console.log("PASS: Cross-owner modification blocked");

        const updated = await call(
            `/vehicles/${vehicleId}/status`,
            "PATCH",{status:"maintenance"},a
        );

        assert.equal(updated.status,200);
        assert.equal(updated.data.data.status,"maintenance");

        console.log("PASS: Vehicle status updated");

        const invalidStatus = await call(
            `/vehicles/${vehicleId}/status`,
            "PATCH",{status:"assigned"},a
        );

        assert.equal(invalidStatus.status,400);

        console.log("PASS: Unauthorized assignment blocked");

        const anonymousOrder = await call("/orders");
        const anonymousVehicle = await call("/vehicles");

        assert.equal(anonymousOrder.status,401);
        assert.equal(anonymousVehicle.status,401);

        console.log("PASS: Anonymous access blocked");

        console.log("ALL 14 BUSINESS MANAGEMENT CHECKS PASSED");

    }catch(error){

        console.error("BUSINESS TEST FAILED:",error.message);
        process.exitCode=1;

    }finally{

        try{

            if(users.length){

                await connectDB();

                await Order.deleteMany({
                    ownerId:{$in:users}
                });

                await Vehicle.deleteMany({
                    ownerId:{$in:users}
                });

                await User.deleteMany({
                    _id:{$in:users}
                });

                console.log("Temporary test records removed");
            }

        }finally{

            await mongoose.disconnect();
        }
    }
}

run();

