const mongoose = require("mongoose");
const assert = require("node:assert/strict");

const connectDB = require("../server/config/db");
const RoutePlan = require("../server/models/RoutePlan");

async function testDatabase() {

    let id;

    try {

        await connectDB({
            dbName:"routeoptima_smoke"
        });

        const plan = await RoutePlan.create({
            title:"Persistence Test",
            mode:"single",
            input:{
                locations:["Depot","A","B"]
            },
            result:{
                route:[0,1,2,0],
                totalDistance:5000
            }
        });

        id = plan._id;

        console.log("Document inserted");

        await mongoose.disconnect();

        await connectDB({
            dbName:"routeoptima_smoke"
        });

        const saved = await RoutePlan.findById(id);

        assert.ok(saved);
        assert.equal(saved.title,"Persistence Test");
        assert.equal(saved.result.totalDistance,5000);

        console.log("Persistent storage verified");

    } catch(error) {

        console.error("DATABASE TEST FAILED:",error.name);
        process.exitCode = 1;

    } finally {

        try {
            if (id && mongoose.connection.readyState === 1) {
                await RoutePlan.deleteOne({_id:id});
                console.log("Test document deleted");
            }
        } finally {
            await mongoose.disconnect();
        }
    }
}

testDatabase();
