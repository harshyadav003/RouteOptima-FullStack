const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("./authenticatedRequest");
const createApp = require("../server/app");

const locations = Array.from({length:7},(_,i)=>({
    name:`Location ${i}`,
    lat:28.60+i*0.001,
    lng:77.20
}));

const matrix = locations.map((_,i)=>
    locations.map((_,j)=>i===j?0:100)
);

const app = createApp(async()=>({
    distances:matrix,
    durations:matrix
}));

const vehicles = [
    {id:"V1",capacity:10},
    {id:"V2",capacity:10}
];

test("Fleet API recovers greedy allocation failure",async()=>{

    const response = await request(app)
        .post("/api/fleet/optimize")
        .send({
            locations,
            demands:[0,6,5,3,2,2,2],
            vehicles
        });

    assert.equal(response.status,200);

    const r = response.body.data;

    assert.equal(r.complete,true);
    assert.equal(r.assignedCount,6);
    assert.equal(r.baselineUnassigned,1);
    assert.equal(r.capacitySearch,"found");

    const assigned = r.routes.flatMap(v=>{
        assert.ok(v.load<=v.capacity);
        return v.route.slice(1,-1);
    });

    assert.deepEqual(
        assigned.sort((a,b)=>a-b),
        [1,2,3,4,5,6]
    );
});

test("Fleet API reports infeasible capacity",async()=>{

    const response = await request(app)
        .post("/api/fleet/optimize")
        .send({
            locations,
            demands:[0,20,5,3,2,2,2],
            vehicles
        });

    assert.equal(response.status,200);

    const r = response.body.data;

    assert.equal(r.complete,false);
    assert.equal(r.capacitySearch,"infeasible");
    assert.ok(r.unassigned.includes(1));
});

