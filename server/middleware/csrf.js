function csrfProtection(req,res,next){

    if(["GET","HEAD","OPTIONS"].includes(req.method)){
        return next();
    }

    const allowedOrigins = (
        process.env.CLIENT_ORIGIN || "http://localhost:5173"
    ).split(",").map(origin=>origin.trim());

    const origin = req.get("Origin");

    if(origin && !allowedOrigins.includes(origin)){
        console.warn("Origin mismatch:", JSON.stringify({
            received: origin,
            allowed: allowedOrigins
        }));
        return res.status(403).json({
            error:"Untrusted request origin"
        });
    }

    if(req.cookies?.routeoptima_session || origin){

        if(!origin || req.get("X-Requested-With") !== "RouteOptima"){
            return res.status(403).json({
                error:"CSRF validation failed"
            });
        }
    }

    next();
}

module.exports = csrfProtection;

