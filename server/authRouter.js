const { setSessionCookie, clearSessionCookie } =
    require("./utils/sessionCookie");
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const User = require("./models/User");

const {
    hashPassword,
    verifyPassword
} = require("./utils/password");

const {
    createToken,
    requireAuth
} = require("./middleware/auth");

function publicUser(user) {

    return {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role
    };
}

function validCredentials(email, password) {

    return typeof email === "string" &&
        email.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
        typeof password === "string" &&
        password.length >= 12 &&
        password.length <= 128;
}

function createAuthRouter() {

    const router = express.Router();

    const loginLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 10,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        message: {
            error: "Too many attempts. Try again later."
        }
    });

    const registerLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 5,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        message: {
            error: "Too many registration attempts. Try again later."
        }
    });

    router.post("/register", registerLimiter, async(req,res)=>{

        const {
            name, email, password, accountType = "personal"
        } = req.body || {};

        if (
            typeof name !== "string" ||
            !name.trim() || !["personal","business"].includes(accountType) ||
            name.length > 100 ||
            !validCredentials(email,password)
        ) {
            return res.status(400).json({
                error: "Invalid registration details"
            });
        }

        try {

            const user = await User.create({
                name: name.trim(),
                email: email.trim().toLowerCase(),
                passwordHash: await hashPassword(password),
                role: accountType === "business" ? "owner" : "personal"
            });

            const token = createToken(user);
            setSessionCookie(res,token);

            res.status(201).json({
                success: true,
                user: publicUser(user),
                ...(process.env.NODE_ENV !== "production" ? {token} : {})
            });

        } catch(error) {

            if (error.code === 11000) {
                return res.status(409).json({
                    error: "Email already registered"
                });
            }

            res.status(500).json({
                error: "Registration failed"
            });
        }
    });

    router.post("/login", loginLimiter, async(req,res)=>{

        const { email, password } = req.body || {};

        if (!validCredentials(email,password)) {
            return res.status(400).json({
                error: "Invalid credentials"
            });
        }

        try {

            const user = await User.findOne({
                email: email.trim().toLowerCase()
            }).select("+passwordHash");

            const valid = await verifyPassword(
                password,
                user?.passwordHash ||
                "00000000000000000000000000000000:" +
                "0".repeat(128)
            );

            if (!user || !user.active || !valid) {
                return res.status(401).json({
                    error: "Invalid email or password"
                });
            }

            const token = createToken(user);
            setSessionCookie(res,token);

            res.json({
                success: true,
                user: publicUser(user),
                ...(process.env.NODE_ENV !== "production" ? {token} : {})
            });

        } catch {
            res.status(500).json({
                error: "Login failed"
            });
        }
    });

    router.get("/me", requireAuth, (req,res)=>{

        res.json({
            success: true,
            user: publicUser(req.user)
        });
    });

    router.post("/logout",(req,res)=>{
        clearSessionCookie(res);
        res.json({success:true});
    });

    return router;
}

module.exports = createAuthRouter;




