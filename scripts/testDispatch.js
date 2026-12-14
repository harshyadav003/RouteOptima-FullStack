const assert = require("node:assert/strict");
const {randomBytes} = require("node:crypto");
const mongoose = require("mongoose");

const connectDB = require("../server/config/db");
const User = require("../server/models/User");
const Order = require("../server/models/Order");
const Vehicle = require("../server/models/Vehicle");

const base = "http://127.0.0.1:5000/api";
const users = [];

async function call(path,method="GET",body,token){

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

        const a = await register("Dispatch Owner A");
        const b = await register("Dispatch Owner B");

        const orderIds = [];
        const vehicleIds = [];

        const locations = [
            {lat:28.6129,lng:77.2295},
            {lat:28.6392,lng:77.2408},
            {lat:28.6304,lng:77.2177}
        ];

        for(let i=0;i<locations.length;i++){

            const response = await call("/orders","POST",{
                customerName:`Customer ${i+1}`,
                address:`Delhi Test Location ${i+1}`,
                ...locations[i],
                demand:10
            },a);

            assert.equal(response.status,201);
            orderIds.push(response.data.data._id);
        }

        for(let i=0;i<2;i++){

            const response = await call("/vehicles","POST",{
                name:`Delivery Van ${i+1}`,
                registrationNumber:`DISPATCHTEST${i+1}`,
                type:"van",
                capacity:20
            },a);

            assert.equal(response.status,201);
            vehicleIds.push(response.data.data._id);
        }

        console.log("PASS: Database orders and vehicles created");

        const input = {
            orderIds,
            vehicleIds,
            depot:{
                lat:28.6402,
                lng:77.2204
            }
        };

        const preview = await call(
            "/dispatch/preview","POST",input,a
        );

        assert.equal(
            preview.status,200,
            preview.data.error || "Preview failed"
        );

        const result = preview.data.data;

        assert.equal(result.preview,true);

        console.log("PASS: Real-road dispatch preview");

        assert.equal(result.complete,true);
        assert.equal(result.unassigned.length,0);

        console.log("PASS: All deliveries assigned");

        const assigned = result.routes.flatMap(
            route=>route.deliveries.map(d=>d.orderId)
        );

        assert.deepEqual(
            [...assigned].sort(),
            [...orderIds].sort()
        );

        console.log("PASS: Every delivery assigned exactly once");

        assert.ok(result.routes.every(
            route=>route.load<=route.capacity
        ));

        console.log("PASS: Vehicle capacity respected");

        assert.equal(result.vehiclesUsed,2);

        console.log("PASS: Multiple vehicles utilized");

        assert.ok(result.totalDistanceMeters>0);

        console.log("PASS: Valid road distance calculated");

        const partial = await call("/dispatch/preview","POST",{
            ...input,
            vehicleIds:[vehicleIds[0]]
        },a);

        assert.equal(partial.status,200);
        assert.equal(partial.data.data.complete,false);
        assert.ok(partial.data.data.unassigned.length>0);

        console.log("PASS: Insufficient capacity detected");

        const forbidden = await call(
            "/dispatch/preview","POST",input,b
        );

        assert.equal(forbidden.status,409);

        console.log("PASS: Cross-owner dispatch blocked");

        const duplicate = await call("/dispatch/preview","POST",{
            ...input,
            orderIds:[orderIds[0],orderIds[0]]
        },a);

        assert.equal(duplicate.status,400);

        console.log("PASS: Duplicate order selection rejected");

        const anonymous = await call(
            "/dispatch/preview","POST",input
        );

        assert.equal(anonymous.status,401);

        console.log("PASS: Anonymous dispatch blocked");

        const orders = await call("/orders","GET",null,a);
        const vehicles = await call("/vehicles","GET",null,a);

        assert.equal(orders.status,200);
        assert.equal(vehicles.status,200);
        assert.equal(orders.data.data.length,3);
        assert.equal(vehicles.data.data.length,2);

        assert.ok(orders.data.data.every(
            order=>order.status==="pending"
        ));

        assert.ok(vehicles.data.data.every(
            vehicle=>vehicle.status==="available"
        ));

        console.log("PASS: Preview preserves database status");

        console.log("\nDISPATCH SUMMARY");

        console.table(result.routes.map(route=>({
            vehicle:route.vehicleName,
            deliveries:route.deliveries.length,
            load:route.load,
            capacity:route.capacity,
            distanceKm:(route.distanceMeters/1000).toFixed(2)
        })));

        console.log("Total distance:",
            (result.totalDistanceMeters/1000).toFixed(2),"km"
        );

        console.log("ALL 12 DISPATCH CHECKS PASSED");

    }catch(error){

        console.error("DISPATCH TEST FAILED:",error.message);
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

