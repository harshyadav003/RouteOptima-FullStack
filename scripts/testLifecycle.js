const assert = require("node:assert/strict");
const {randomBytes} = require("node:crypto");
const mongoose = require("mongoose");

const connectDB = require("../server/config/db");
const User = require("../server/models/User");
const Order = require("../server/models/Order");
const Vehicle = require("../server/models/Vehicle");
const Dispatch = require("../server/models/Dispatch");

const base = "http://127.0.0.1:5000/api";

let ownerId;
let passed = 0;

function pass(message){
    passed++;
    console.log("PASS:",message);
}

async function call(path,method="GET",body,token){

    const headers = {
        "Content-Type":"application/json"
    };

    if(token){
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

async function createDriver(token,name){

    const email =
        `driver-${randomBytes(8).toString("hex")}@example.com`;

    const password = randomBytes(24).toString("hex");

    const created = await call("/drivers","POST",{
        name,email,password
    },token);

    assert.equal(created.status,201);

    const login = await call("/auth/login","POST",{
        email,password
    });

    assert.equal(login.status,200);

    return {
        id:created.data.data.id,
        token:login.data.token
    };
}

async function run(){

    try{

        const owner = await call("/auth/register","POST",{ accountType: "business",
            name:"Lifecycle Test Owner",
            email:`test-${randomBytes(8).toString("hex")}@example.com`,
            password:randomBytes(24).toString("hex")
        });

        assert.equal(owner.status,201);

        ownerId = owner.data.user.id;
        const token = owner.data.token;

        const driver = await createDriver(token,"Driver A");
        const other = await createDriver(token,"Driver B");

        const vehicle = await call("/vehicles","POST",{
            name:"Lifecycle Test Van",
            registrationNumber:randomBytes(6).toString("hex"),
            type:"van",
            capacity:50
        },token);

        assert.equal(vehicle.status,201);

        const vehicleId = vehicle.data.data._id;

        const assigned = await call(
            `/drivers/${driver.id}/vehicle`,
            "PATCH",{vehicleId},token
        );

        assert.equal(assigned.status,200);

        const orderIds = [];

        for(let i=0;i<2;i++){

            const order = await call("/orders","POST",{
                customerName:`Customer ${i+1}`,
                address:`Delhi Test Location ${i+1}`,
                lat:28.6129+i*0.005,
                lng:77.2295+i*0.005,
                demand:10
            },token);

            assert.equal(order.status,201);

            orderIds.push(order.data.data._id);
        }

        const confirmed = await call(
            "/dispatch/confirm","POST",{
                orderIds,
                vehicleIds:[vehicleId],
                depot:{lat:28.6402,lng:77.2204}
            },token
        );

        assert.equal(
            confirmed.status,201,
            confirmed.data.error
        );

        const dispatchId = confirmed.data.data._id;

        pass("Transactional dispatch confirmed");

        const deliveries = await call(
            "/deliveries","GET",null,driver.token
        );

        assert.equal(deliveries.status,200);

        assert.equal(deliveries.data.data.length,1);
        assert.equal(deliveries.data.data[0].orders.length,2);

        pass("Driver can access assigned deliveries");

        const hidden = await call(
            "/deliveries","GET",null,other.token
        );

        assert.equal(hidden.status,200);
        assert.equal(hidden.data.data.length,0);

        pass("Other driver cannot view deliveries");

        const path1 =
            `/deliveries/${dispatchId}/orders/${orderIds[0]}`;

        const path2 =
            `/deliveries/${dispatchId}/orders/${orderIds[1]}`;

        const forbidden = await call(
            path1,"PATCH",{action:"start"},other.token
        );

        assert.equal(forbidden.status,409);

        pass("Unauthorized delivery update blocked");

        const premature = await call(
            path1,"PATCH",{action:"complete"},driver.token
        );

        assert.equal(premature.status,409);

        pass("Invalid status transition rejected");

        const started = await call(
            path1,"PATCH",{action:"start"},driver.token
        );

        assert.equal(started.status,200);

        await connectDB();

        assert.equal(
            (await Order.findById(orderIds[0])).status,
            "in-transit"
        );

        pass("Delivery started successfully");

        const completed = await call(
            path1,"PATCH",{action:"complete"},driver.token
        );

        assert.equal(completed.status,200);

        assert.equal(
            (await Order.findById(orderIds[0])).status,
            "delivered"
        );

        pass("First delivery completed");

        const reserved = await Vehicle.findById(vehicleId);

        assert.equal(reserved.status,"assigned");

        pass("Premature vehicle release prevented");

        const duplicate = await call(
            path1,"PATCH",{action:"complete"},driver.token
        );

        assert.equal(duplicate.status,409);

        pass("Duplicate completion rejected");

        const secondStart = await call(
            path2,"PATCH",{action:"start"},driver.token
        );

        assert.equal(secondStart.status,200);

        const secondComplete = await call(
            path2,"PATCH",{action:"complete"},driver.token
        );

        assert.equal(secondComplete.status,200);

        pass("Second delivery completed");

        const released = await Vehicle.findById(vehicleId);

        assert.equal(released.status,"available");

        pass("Vehicle automatically released");

        const dispatch = await Dispatch.findById(dispatchId);

        assert.equal(dispatch.status,"completed");

        assert.ok(dispatch.assignments.every(
            a=>a.status==="completed"
        ));

        pass("Dispatch automatically completed");

        const ownerAccess = await call(
            "/deliveries","GET",null,token
        );

        assert.equal(ownerAccess.status,403);

        pass("Driver-only endpoint protected");

        const anonymous = await call("/deliveries");

        assert.equal(anonymous.status,401);

        pass("Anonymous access blocked");

        console.log(`ALL ${passed} LIFECYCLE CHECKS PASSED`);

    }catch(error){

        console.error("LIFECYCLE TEST FAILED:",error.message);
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

