const test = require("node:test");
const assert = require("node:assert/strict");

const replan = require("../engine/replanRoute");
const { routeDistance } = require("../engine/routeUtils");

const matrix = [
    [0,10,20,30,40],
    [10,0,5,20,30],
    [20,5,0,10,15],
    [30,20,10,0,5],
    [40,30,15,5,0]
];

const options = {
    current:2,
    deliveries:[1,2,3,4],
    completed:[1,2],
    depot:0
};

test("Completed deliveries are not reassigned",()=>{

    const r = replan(matrix,options);

    assert.equal(r.remainingCount,2);

    assert.deepEqual(
        r.route.slice(1,-1).sort((a,b)=>a-b),
        [3,4]
    );

    assert.ok(!r.route.includes(1));
});

test("Replanning starts at current location",()=>{

    const r = replan(matrix,options);

    assert.equal(r.route[0],2);
});

test("Vehicle returns to original depot",()=>{

    const r = replan(matrix,options);

    assert.equal(r.route.at(-1),0);

    assert.equal(r.totalCost,50);

    assert.equal(
        r.totalCost,
        routeDistance(matrix,r.route)
    );
});

test("One-way replanning supported",()=>{

    const r = replan(matrix,{
        ...options,
        returnToDepot:false
    });

    assert.deepEqual(r.route,[2,3,4]);
    assert.equal(r.totalCost,15);
});

test("New delivery included in replanning",()=>{

    const r = replan(matrix,{
        ...options,
        deliveries:[1,2,3,4]
    });

    assert.ok(r.route.includes(4));
    assert.equal(r.remainingCount,2);
});

test("All deliveries completed",()=>{

    const r = replan(matrix,{
        ...options,
        completed:[1,2,3,4]
    });

    assert.deepEqual(r.route,[2,0]);
    assert.equal(r.totalCost,20);
    assert.equal(r.remainingCount,0);
});

test("Invalid completed delivery rejected",()=>{

    assert.throws(()=>replan(matrix,{
        ...options,
        completed:[1,2,7]
    }));
});

test("Large remaining routes use advanced heuristic",()=>{

    const n = 18;

    const m = Array.from({length:n},(_,i)=>
        Array.from({length:n},(_,j)=>
            i===j?0:1+Math.abs(i-j)
        )
    );

    const r = replan(m,{
        current:0,
        deliveries:Array.from(
            {length:17},(_,i)=>i+1
        )
    });

    assert.equal(r.optimalityVerified,false);
    assert.equal(r.remainingCount,17);
    assert.equal(r.route.length,19);

    assert.deepEqual(
        r.route.slice(1,-1).sort((a,b)=>a-b),
        Array.from({length:17},(_,i)=>i+1)
    );
});
