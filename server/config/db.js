const mongoose = require("mongoose");

require("dotenv").config({
    path:require("node:path").join(__dirname,"../../.env"),
    quiet:true
});

async function connectDB(options = {}) {

    const uri = process.env.MONGODB_URI;

    if (!uri) {
        throw new Error("MONGODB_URI is missing");
    }

    await mongoose.connect(uri,{
        serverSelectionTimeoutMS:5000,
        ...options
    });

    console.log("MongoDB connected");

    return mongoose.connection;
}

module.exports = connectDB;
