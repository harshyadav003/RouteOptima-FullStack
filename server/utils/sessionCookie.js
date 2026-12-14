const COOKIE_NAME = "routeoptima_session";

function cookieOptions(){

    return {
        httpOnly:true,
        secure:process.env.NODE_ENV === "production",
        sameSite:"strict",
        path:"/api"
    };
}

function setSessionCookie(res,token){

    res.cookie(COOKIE_NAME,token,{
        ...cookieOptions(),
        maxAge:60*60*1000
    });
}

function clearSessionCookie(res){

    res.clearCookie(COOKIE_NAME,cookieOptions());
}

module.exports = {
    COOKIE_NAME,
    setSessionCookie,
    clearSessionCookie
};
