const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const mongoose = require("mongoose");

const connectDB = require("../server/config/db");
const User = require("../server/models/User");

const base = "http://127.0.0.1:5000/api/auth";

const email = `test-${randomBytes(8).toString("hex")}@example.com`;
const password = randomBytes(24).toString("hex");

let userId;

async function call(path, method, body, token) {

    const headers = {
        "Content-Type": "application/json"
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(base + path, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
    });

    return {
        status: response.status,
        data: await response.json()
    };
}

async function run() {

    try {

        const register = await call("/register","POST",{
            name:"RouteOptima Test",
            email,
            password,
            role:"driver"
        });

        assert.equal(register.status,201);

        userId = register.data.user.id;

        assert.equal(register.data.user.role,"personal");
        assert.ok(register.data.token);

        console.log("PASS: Registration");
        console.log("PASS: Unauthorized role assignment prevented");

        const login = await call("/login","POST",{
            email,password
        });

        assert.equal(login.status,200);
        assert.ok(login.data.token);

        console.log("PASS: Login");

        const profile = await call(
            "/me","GET",null,login.data.token
        );

        assert.equal(profile.status,200);
        assert.equal(profile.data.user.email,email);

        console.log("PASS: JWT authentication");

        const denied = await call("/me","GET");

        assert.equal(denied.status,401);

        console.log("PASS: Unauthorized request blocked");

        const wrong = await call("/login","POST",{
            email,
            password:"IncorrectPassword123"
        });

        assert.equal(wrong.status,401);

        console.log("PASS: Incorrect password rejected");

        const duplicate = await call("/register","POST",{
            name:"Duplicate Test",
            email,password
        });

        assert.equal(duplicate.status,409);

        console.log("PASS: Duplicate account prevented");

        await connectDB();

        const user = await User.findById(userId)
            .select("+passwordHash");

        assert.ok(user);
        assert.notEqual(user.passwordHash,password);

        console.log("PASS: Secure password storage");

        console.log("ALL 8 AUTHENTICATION CHECKS PASSED");

    } catch(error) {

        console.error("AUTH TEST FAILED:",error.message);
        process.exitCode = 1;

    } finally {

        try {
            if (userId) {
                if (mongoose.connection.readyState !== 1) {
                    await connectDB();
                }

                await User.deleteOne({_id:userId});

                console.log("Test account removed");
            }
        } finally {
            await mongoose.disconnect();
        }
    }
}

run();

