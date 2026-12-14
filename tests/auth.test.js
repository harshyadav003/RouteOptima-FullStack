const test = require("node:test");
const assert = require("node:assert/strict");

const {
    hashPassword,
    verifyPassword
} = require("../server/utils/password");

const {
    requireRole
} = require("../server/middleware/auth");

test("Password stored as hash",async()=>{

    const password = "TestPassword123";
    const hash = await hashPassword(password);

    assert.notEqual(hash,password);
    assert.ok(await verifyPassword(password,hash));
});

test("Incorrect password rejected",async()=>{

    const hash = await hashPassword("TestPassword123");

    assert.equal(
        await verifyPassword("WrongPassword123",hash),
        false
    );
});

test("Identical passwords use different salts",async()=>{

    const a = await hashPassword("TestPassword123");
    const b = await hashPassword("TestPassword123");

    assert.notEqual(a,b);
});

test("Driver cannot access owner-only endpoint",()=>{

    let status;

    const res = {
        status(code) {
            status = code;
            return this;
        },
        json() {}
    };

    requireRole("owner")(
        {user:{role:"driver"}},
        res,
        ()=>assert.fail("Unauthorized access")
    );

    assert.equal(status,403);
});

test("Owner can access owner-only endpoint",()=>{

    let allowed = false;

    requireRole("owner")(
        {user:{role:"owner"}},
        {},
        ()=>{allowed=true;}
    );

    assert.equal(allowed,true);
});
