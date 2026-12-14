const assert = require("node:assert/strict");
const {randomBytes} = require("node:crypto");
const mongoose = require("mongoose");

const connectDB = require("../server/config/db");
const User = require("../server/models/User");
const Order = require("../server/models/Order");
const Vehicle = require("../server/models/Vehicle");
const Dispatch = require("../server/models/Dispatch");

const {
    confirmDispatch,
    DispatchConflict
} = require("../server/services/confirmDispatch");

const base = "http://127.0.0.1:5000/api";
let ownerId;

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

async function createOrder(token){

    const response = await call("/orders","POST",{
        customerName:"Test Customer",
        address:"Delhi Test Location",
        lat:28.6129,
        lng:77.2295,
        demand:10
    },token);

    assert.equal(response.status,201);
    return response.data.data._id;
}

async function createVehicle(token){

    const response = await call("/vehicles","POST",{
        name:"Test Van",
        registrationNumber:randomBytes(6).toString("hex"),
        type:"van",
        capacity:20
    },token);

    assert.equal(response.status,201);
    return response.data.data._id;
}

async function run(){

    try{

        const account = await call("/auth/register","POST",{ accountType: "business",
            name:"Transaction Test Owner",
            email:`test-${randomBytes(8).toString("hex")}@example.com`,
            password:randomBytes(24).toString("hex")
        });

        assert.equal(account.status,201);

        ownerId = account.data.user.id;

        const token = account.data.token;

        const driver = await call("/drivers","POST",{
            name:"Transaction Test Driver",
            email:`driver-${randomBytes(8).toString("hex")}@example.com`,
            password:randomBytes(24).toString("hex")
        },token);

        assert.equal(driver.status,201);

        const driverId = driver.data.data.id;

        const orderId = await createOrder(token);
        const vehicleId = await createVehicle(token);

        const assignment = await call(
            `/drivers/${driverId}/vehicle`,
            "PATCH",{vehicleId},token
        );

        assert.equal(assignment.status,200);

        console.log("PASS: Dispatch test data created");

        const input = {
            orderIds:[orderId],
            vehicleIds:[vehicleId],
            depot:{lat:28.6402,lng:77.2204}
        };

        const responses = await Promise.all([
            call("/dispatch/confirm","POST",input,token),
            call("/dispatch/confirm","POST",input,token)
        ]);

        const statuses = responses.map(r=>r.status);

        console.log("Concurrent responses:",statuses);

        assert.deepEqual(
            [...statuses].sort((a,b)=>a-b),
            [201,409]
        );

        console.log("PASS: Exactly one concurrent request succeeded");

        await connectDB();

        const dispatches = await Dispatch.find({ownerId});

        assert.equal(dispatches.length,1);

        console.log("PASS: Exactly one dispatch persisted");

        const order = await Order.findById(orderId);

        assert.equal(order.status,"assigned");

        console.log("PASS: Order assigned correctly");

        const vehicle = await Vehicle.findById(vehicleId);

        assert.equal(vehicle.status,"assigned");

        console.log("PASS: Vehicle reserved correctly");

        const history = await call(
            "/dispatch/history","GET",null,token
        );

        assert.equal(history.status,200);
        assert.equal(history.data.data.length,1);

        console.log("PASS: Dispatch history retrieved");

        const repeated = await call(
            "/dispatch/confirm","POST",input,token
        );

        assert.equal(repeated.status,409);

        console.log("PASS: Repeated dispatch rejected");

        const rollbackOrder = await createOrder(token);
        const rollbackVehicle = await createVehicle(token);

        const secondDriver = await call("/drivers","POST",{
            name:"Rollback Test Driver",
            email:`driver-${randomBytes(8).toString("hex")}@example.com`,
            password:randomBytes(24).toString("hex")
        },token);

        assert.equal(secondDriver.status,201);

        const secondAssignment = await call(
            `/drivers/${secondDriver.data.data.id}/vehicle`,
            "PATCH",
            {vehicleId:rollbackVehicle},
            token
        );

        assert.equal(secondAssignment.status,200);

        await assert.rejects(
            confirmDispatch(ownerId,input.depot,{
                complete:true,
                routes:[{
                    vehicleId:rollbackVehicle,
                    distanceMeters:1000,
                    deliveries:[
                        {orderId:rollbackOrder},
                        {orderId}
                    ]
                }]
            }),
            DispatchConflict
        );

        console.log("PASS: Transaction conflict detected");

        const unchangedOrder = await Order.findById(rollbackOrder);
        const unchangedVehicle = await Vehicle.findById(rollbackVehicle);

        assert.equal(unchangedOrder.status,"pending");
        assert.equal(unchangedVehicle.status,"available");

        console.log("PASS: Partial order update rolled back");

        assert.equal(
            await Dispatch.countDocuments({ownerId}),
            1
        );

        console.log("PASS: Failed transaction created no dispatch");

        console.log("ALL 10 TRANSACTION CHECKS PASSED");

    }catch(error){

        console.error("TRANSACTION TEST FAILED:",error.message);
        process.exitCode=1;

    }finally{

        try{

            if(ownerId){

                if(mongoose.connection.readyState!==1){
                    await connectDB();
                }

                await Dispatch.deleteMany({ownerId});
                await Order.deleteMany({ownerId});
                await Vehicle.deleteMany({ownerId});
                await User.deleteMany({ownerId,role:"driver"});
                await User.deleteOne({_id:ownerId});

                console.log("Temporary test records removed");
            }

        }finally{

            await mongoose.disconnect();
        }
    }
}

run();

