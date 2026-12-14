const assert = require("node:assert/strict");

const BASE = "http://localhost:5000/api";

let passed = 0;

async function call(path,method="GET",body=null,token=null){

    const response = await fetch(BASE+path,{
        method,
        headers:{
            "Content-Type":"application/json",
            ...(token ? {Authorization:`Bearer ${token}`} : {})
        },
        body:body ? JSON.stringify(body) : undefined
    });

    return {
        status:response.status,
        data:await response.json()
    };
}

function check(name,actual,expected){
    assert.equal(actual,expected);
    passed++;
    console.log("PASS:",name);
}

async function run(){

    const stamp = Date.now();

    const personal = await call("/auth/register","POST",{
        name:"Personal Test",
        email:`personal-${stamp}@example.com`,
        password:"TestPassword123!",
        accountType:"personal"
    });

    check("Personal registration",personal.status,201);
    check("Personal role assigned",personal.data.user.role,"personal");

    const business = await call("/auth/register","POST",{
        name:"Business Test",
        email:`business-${stamp}@example.com`,
        password:"TestPassword123!",
        accountType:"business"
    });

    check("Business registration",business.status,201);
    check("Business role assigned",business.data.user.role,"owner");

    const invalid = await call("/auth/register","POST",{
        name:"Invalid Role",
        email:`invalid-${stamp}@example.com`,
        password:"TestPassword123!",
        accountType:"driver"
    });

    check("Public driver registration rejected",invalid.status,400);

    const token = personal.data.token;

    for(const path of [
        "/orders",
        "/vehicles",
        "/drivers",
        "/dispatch/history",
        "/deliveries"
    ]){

        const response = await call(path,"GET",null,token);

        check(`Personal access blocked: ${path}`,response.status,403);
    }

    const plans = await call("/plans","GET",null,token);

    check("Personal saved routes accessible",plans.status,200);

    const orders = await call(
        "/orders","GET",null,business.data.token
    );

    check("Business orders accessible",orders.status,200);

    const denied = await call(
        "/auth/me","GET",null,"invalid-token"
    );

    check("Invalid JWT rejected",denied.status,401);

    console.log(`ALL ${passed} ACCOUNT SEPARATION CHECKS PASSED`);
}

run().catch(error=>{
    console.error("ACCOUNT TEST FAILED:",error.message);
    process.exitCode=1;
});
