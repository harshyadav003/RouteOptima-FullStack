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

    const port = Number(process.env.PORT || 5000);
    const host = process.env.NODE_ENV === "production"
        ? "0.0.0.0"
        : "127.0.0.1";

    createApp().listen(port,host,()=>{

        console.log("RouteOptima API is running");
        console.log("Database connected");
        console.log("Authentication enabled");
        console.log(`Server listening on port ${port}`);

    });
}

start().catch(error=>{

    console.error("Startup failed:",error.name);
    console.error("Error code:",error.code ?? "none");
    console.error("JWT valid length:",(process.env.JWT_SECRET || "").length >= 64);
    console.error("MongoDB URI configured:",Boolean(process.env.MONGODB_URI));
    console.error("Error category:",error.message === "JWT secret not configured" ? "Invalid JWT configuration" : "Other startup error");

    process.exit(1);
});




