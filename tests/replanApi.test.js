const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("./authenticatedRequest");

const createApp = require("../server/app");

const distances = [
    [0,10,20,30,40],
    [10,0,5,20,30],
    [20,5,0,10,15],
    [30,20,10,0,5],
    [40,30,15,5,0]
];

const durations = distances.map(row=>row.map(v=>v*2));

const getMatrix = async()=>({
    distances,durations
});

const payload = {
    locations:Array.from({length:5},(_,i)=>({
        name:`Location ${i}`,
        lat:28.60+i*0.001,
        lng:77.20
    })),

    current:2,
    deliveries:[1,2,3,4],
    completed:[1,2],
    depot:0
};

const app = createApp(getMatrix);

function send(body,server=app) {
    return request(server)
        .post("/api/routes/replan")
        .send(body);
}

test("Replanning API excludes completed deliveries",async()=>{

    const response = await send(payload);

    assert.equal(response.status,200);

    const r = response.body.data;

    assert.equal(r.route[0],2);
    assert.equal(r.route.at(-1),0);
    assert.equal(r.completedCount,2);
    assert.equal(r.remainingCount,2);
    assert.equal(r.totalDistance,50);

    assert.deepEqual(
        r.route.slice(1,-1).sort((a,b)=>a-b),
        [3,4]
    );
});

test("Replanning API supports one-way journeys",async()=>{

    const response = await send({
        ...payload,
        returnToDepot:false
    });

    assert.equal(response.status,200);
    assert.deepEqual(response.body.data.route,[2,3,4]);
    assert.equal(response.body.data.totalDistance,15);
});

test("Replanning supports duration objective",async()=>{

    const response = await send({
        ...payload,
        objective:"duration",
        returnToDepot:false
    });

    assert.equal(response.status,200);
    assert.equal(response.body.data.totalCost,30);
    assert.equal(response.body.data.objectiveUnit,"seconds");
});

test("Invalid completed delivery rejected",async()=>{

    const response = await send({
        ...payload,
        completed:[1,2,99]
    });

    assert.equal(response.status,400);
});

test("Replanned road geometry follows stop sequence",async()=>{

    const server = createApp(
        getMatrix,
        async stops=>({
            geometry:{
                type:"LineString",
                coordinates:stops.map(p=>[p.lng,p.lat])
            },
            distance:50,
            duration:100
        })
    );

    const response = await send({
        ...payload,
        includeGeometry:true
    },server);

    assert.equal(response.status,200);

    const r = response.body.data;

    assert.deepEqual(
        r.geometry.coordinates,
        r.route.map(i=>[
            payload.locations[i].lng,
            payload.locations[i].lat
        ])
    );
});

test("Replanning survives geometry failure",async()=>{

    const server = createApp(
        getMatrix,
        async()=>{throw new Error("Unavailable");}
    );

    const response = await send({
        ...payload,
        includeGeometry:true
    },server);

    assert.equal(response.status,200);
    assert.equal(response.body.data.geometry,null);
    assert.ok(response.body.data.geometryWarning);
});

