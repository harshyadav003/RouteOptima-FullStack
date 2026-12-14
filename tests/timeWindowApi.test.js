const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("./authenticatedRequest");
const createApp = require("../server/app");

const matrix = [
    [0,20,20],
    [20,0,20],
    [20,20,0]
];

const payload = {
    locations:[
        {name:"Depot",lat:28.60,lng:77.20},
        {name:"Customer A",lat:28.61,lng:77.20},
        {name:"Customer B",lat:28.62,lng:77.20}
    ],
    demands:[0,1,1],
    vehicles:[{id:"V1",capacity:2}],
    windows:[
        null,
        {earliest:100,latest:120,serviceSeconds:30},
        {earliest:0,latest:80,serviceSeconds:10}
    ],
    shift:{start:0,end:500}
};

const getMatrix = async()=>({
    durations:matrix,
    distances:matrix.map(row=>row.map(v=>v*10))
});

const app = createApp(getMatrix);

function send(body,server=app) {
    return request(server)
        .post("/api/fleet/time-windows")
        .send(body);
}

test("Time-window API generates valid schedule",async()=>{

    const response = await send(payload);

    assert.equal(response.status,200);

    const r = response.body.data;

    assert.equal(r.complete,true);
    assert.equal(r.assignedCount,2);
    assert.equal(r.totalDistance,600);
    assert.deepEqual(r.routes[0].route,[0,2,1,0]);
    assert.equal(r.routes[0].returnTime,150);
});

test("Time-window API respects customer deadlines",async()=>{

    const response = await send(payload);

    assert.equal(response.status,200);

    const schedule = response.body.data.routes[0].schedule;

    assert.equal(schedule.length,2);

    for (const s of schedule) {
        const w = payload.windows[s.stop];

        assert.ok(s.serviceStart>=w.earliest);
        assert.ok(s.serviceStart<=w.latest);

        assert.equal(
            s.departure-s.serviceStart,
            w.serviceSeconds
        );
    }
});

test("Invalid shift rejected",async()=>{

    const response = await send({
        ...payload,
        shift:{start:500,end:100}
    });

    assert.equal(response.status,400);
});

test("Unassigned deliveries explicitly returned",async()=>{

    const response = await send({
        ...payload,
        vehicles:[{id:"V1",capacity:1}]
    });

    assert.equal(response.status,200);
    assert.equal(response.body.data.complete,false);
    assert.equal(response.body.data.unassigned.length,1);
});

test("Time-window routing provider failure handled",async()=>{

    const failingApp = createApp(async()=>{
        throw new Error("Unavailable");
    });

    const response = await send(payload,failingApp);

    assert.equal(response.status,502);
});

test("Scheduled road geometry follows route",async()=>{

    const server = createApp(
        getMatrix,
        async stops=>({
            geometry:{
                type:"LineString",
                coordinates:stops.map(p=>[p.lng,p.lat])
            },
            distance:600,
            duration:60
        })
    );

    const response = await send(
        {...payload,includeGeometry:true},
        server
    );

    assert.equal(response.status,200);

    const v = response.body.data.routes[0];

    assert.deepEqual(
        v.geometry.coordinates,
        v.route.map(i=>[
            payload.locations[i].lng,
            payload.locations[i].lat
        ])
    );
});

test("Scheduled geometry failure preserves schedule",async()=>{

    const server = createApp(
        getMatrix,
        async()=>{throw new Error("Unavailable");}
    );

    const response = await send(
        {...payload,includeGeometry:true},
        server
    );

    assert.equal(response.status,200);
    assert.equal(response.body.data.complete,true);
    assert.equal(response.body.data.routes[0].geometry,null);
    assert.ok(response.body.data.routes[0].geometryWarning);
});

