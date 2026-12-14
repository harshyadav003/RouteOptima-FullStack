const assert = require("node:assert/strict");
const {randomBytes} = require("node:crypto");
const mongoose = require("mongoose");

const connectDB = require("../server/config/db");
const User = require("../server/models/User");
const Vehicle = require("../server/models/Vehicle");

const base = "http://127.0.0.1:5000/api";
const owners = [];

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

    owners.push(response.data.user.id);

    return response.data.token;
}

async function run(){

    try{

        const a = await register("Owner A");
        const b = await register("Owner B");

        const email = `driver-${randomBytes(8).toString("hex")}@example.com`;
        const password = randomBytes(24).toString("hex");

        const created = await call("/drivers","POST",{
            name:"Test Driver",
            email,password
        },a);

        assert.equal(created.status,201);
        assert.equal(created.data.data.role,"driver");

        const driverId = created.data.data.id;

        console.log("PASS: Driver account created");

        const login = await call("/auth/login","POST",{
            email,password
        });

        assert.equal(login.status,200);
        assert.equal(login.data.user.role,"driver");

        const driverToken = login.data.token;

        console.log("PASS: Driver login");

        const list = await call("/drivers","GET",null,a);

        assert.equal(list.status,200);
        assert.ok(list.data.data.some(d=>d._id===driverId));

        console.log("PASS: Owner can list own drivers");

        const hidden = await call("/drivers","GET",null,b);

        assert.equal(hidden.status,200);
        assert.equal(hidden.data.data.length,0);

        console.log("PASS: Driver data isolation");

        const denied = await call(
            "/drivers","GET",null,driverToken
        );

        assert.equal(denied.status,403);

        console.log("PASS: Driver cannot access owner API");

        const vehicleIds = [];

        for(let i=0;i<2;i++){

            const response = await call("/vehicles","POST",{
                name:`Test Van ${i+1}`,
                registrationNumber:`DRIVERTEST${i+1}`,
                type:"van",
                capacity:100
            },a);

            assert.equal(response.status,201);

            vehicleIds.push(response.data.data._id);
        }

        const blocked = await call(
            `/drivers/${driverId}/vehicle`,
            "PATCH",
            {vehicleId:vehicleIds[0]},
            b
        );

        assert.equal(blocked.status,404);

        console.log("PASS: Cross-owner assignment blocked");

        const assigned = await call(
            `/drivers/${driverId}/vehicle`,
            "PATCH",
            {vehicleId:vehicleIds[0]},
            a
        );

        assert.equal(assigned.status,200);
        assert.equal(assigned.data.data.driverId,driverId);

        console.log("PASS: Vehicle assigned to driver");

        const duplicate = await call(
            `/drivers/${driverId}/vehicle`,
            "PATCH",
            {vehicleId:vehicleIds[1]},
            a
        );

        assert.equal(duplicate.status,409);

        console.log("PASS: Multiple vehicle assignment prevented");

        const vehicles = await call(
            "/vehicles","GET",null,a
        );

        assert.equal(vehicles.status,200);

        assert.equal(
            vehicles.data.data.filter(
                v=>v.driverId===driverId
            ).length,
            1
        );

        console.log("PASS: Driver has exactly one vehicle");

        const anonymous = await call("/drivers");

        assert.equal(anonymous.status,401);

        console.log("PASS: Anonymous access blocked");

        console.log("ALL 10 DRIVER MANAGEMENT CHECKS PASSED");

    }catch(error){

        console.error("DRIVER TEST FAILED:",error.message);
        process.exitCode=1;

    }finally{

        try{

            if(owners.length){

                await connectDB();

                await Vehicle.deleteMany({
                    ownerId:{$in:owners}
                });

                await User.deleteMany({
                    ownerId:{$in:owners},
                    role:"driver"
                });

                await User.deleteMany({
                    _id:{$in:owners}
                });

                console.log("Temporary test records removed");
            }

        }finally{

            await mongoose.disconnect();
        }
    }
}

run();

