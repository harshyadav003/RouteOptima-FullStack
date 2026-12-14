const jwt = require("jsonwebtoken");
const User = require("../models/User");

function getSecret() {

    const secret = process.env.JWT_SECRET;

    if (!secret || secret.length < 64) {
        throw new Error("JWT secret not configured");
    }

    return secret;
}

function createToken(user) {

    return jwt.sign(
        {},
        getSecret(),
        {
            subject: String(user._id),
            expiresIn: "1h",
            algorithm: "HS256",
            issuer: "routeoptima",
            audience: "routeoptima-api"
        }
    );
}

async function requireAuth(req, res, next) {

    const header = req.headers.authorization;

    const token = header?.startsWith("Bearer ")
        ? header.slice(7)
        : req.cookies?.routeoptima_session;

    if (!token) {
        return res.status(401).json({
            error: "Authentication required"
        });
    }

    let payload;

    try {
        payload = jwt.verify(
            token,
            getSecret(),
            {
                algorithms: ["HS256"],
                issuer: "routeoptima",
                audience: "routeoptima-api"
            }
        );
    } catch {
        return res.status(401).json({
            error: "Invalid or expired token"
        });
    }

    try {

        const user = await User.findById(payload.sub);

        if (!user || !user.active) {
            return res.status(401).json({
                error: "Account unavailable"
            });
        }

        req.user = user;

        next();

    } catch {
        res.status(503).json({
            error: "Authentication service unavailable"
        });
    }
}

function requireRole(...roles) {

    return (req, res, next) => {

        if (!req.user) {
            return res.status(401).json({
                error: "Authentication required"
            });
        }

        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                error: "Access denied"
            });
        }

        next();
    };
}

module.exports = {
    createToken,
    requireAuth,
    requireRole,
    getSecret
};

