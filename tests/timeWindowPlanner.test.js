const test = require("node:test");
const assert = require("node:assert/strict");

const plan = require("../engine/timeWindowPlanner");

const matrix = [
    [0,20],
    [20,0]
];

const vehicles = [
    {id:"V1",capacity:10}
];

const windows = [
    null,
    {
        earliest:100,
        latest:120,
        serviceSeconds:30
    }
];

const shift = {start:0,end:500};

test("Early arrival generates waiting time",()=>{
    const r = plan(
        matrix,[0,1],vehicles,windows,shift
    );

    const v = r.routes[0];

    assert.equal(r.complete,true);
    assert.equal(v.waitingSeconds,80);
    assert.equal(v.schedule[0].arrival,20);
    assert.equal(v.schedule[0].serviceStart,100);
});

test("Service duration and depot return included",()=>{
    const r = plan(
        matrix,[0,1],vehicles,windows,shift
    );

    assert.equal(r.routes[0].returnTime,150);
    assert.equal(r.routes[0].serviceSeconds,30);
    assert.equal(r.totalTravelTimeSeconds,40);
});

test("Late delivery is not assigned",()=>{
    const r = plan(
        matrix,[0,1],vehicles,
        [
            null,
            {
                earliest:0,
                latest:10,
                serviceSeconds:0
            }
        ],
        shift
    );

    assert.equal(r.complete,false);
    assert.deepEqual(r.unassigned,[1]);
});

test("Vehicle shift deadline respected",()=>{
    const r = plan(
        matrix,[0,1],vehicles,windows,
        {start:0,end:140}
    );

    assert.equal(r.complete,false);
});

test("Vehicle capacity respected",()=>{
    const r = plan(
        matrix,[0,11],vehicles,windows,shift
    );

    assert.equal(r.complete,false);
    assert.deepEqual(r.unassigned,[1]);
    assert.equal(r.routes[0].load,0);
});

test("Invalid time window rejected",()=>{
    assert.throws(()=>plan(
        matrix,[0,1],vehicles,
        [
            null,
            {
                earliest:200,
                latest:100,
                serviceSeconds:0
            }
        ],
        shift
    ));
});

test("Multiple deliveries preserved with depot return",()=>{
    const m = [
        [0,10,20],
        [10,0,10],
        [20,10,0]
    ];

    const r = plan(
        m,
        [0,1,1],
        [{id:"V1",capacity:2}],
        [
            null,
            {earliest:0,latest:200,serviceSeconds:5},
            {earliest:0,latest:200,serviceSeconds:5}
        ],
        {start:0,end:300}
    );

    assert.equal(r.complete,true);

    const v = r.routes[0];

    assert.equal(v.route[0],0);
    assert.equal(v.route.at(-1),0);
    assert.equal(v.route.length,4);
    assert.equal(v.load,2);
    assert.equal(v.schedule.length,2);

    assert.deepEqual(
        v.route.slice(1,-1).sort((a,b)=>a-b),
        [1,2]
    );
});
