const connectDB = require("./config/db");
const createApp = require("./app");
const User = require("./models/User");
const { getSecret } = require("./middleware/auth");

async function start() {

    getSecret();

    await connectDB();

    await User.init();
    await require("./models/Dispatch").init();
    await require("./models/Order").init();
    await require("./models/Vehicle").init();

    createApp().listen(5000,"127.0.0.1",()=>{

        console.log("RouteOptima API is running");
        console.log("Database connected");
        console.log("Authentication enabled");
        console.log("http://127.0.0.1:5000");

    });
}

start().catch(error=>{

    console.error("Startup failed:",error.name);

    process.exit(1);
});


