const test = require("node:test");
const assert = require("node:assert/strict");

const optimizeFleet = require("../engine/fleetLocalSearch");
const { improveFleet } = optimizeFleet;

const advancedFleet = require("../engine/advancedFleetPlanner");
const { routeDistance } = require("../engine/routeUtils");

const matrix = [
    [0,10,10,10,10],
    [10,0,20,1,20],
    [10,20,0,20,1],
    [10,1,20,0,20],
    [10,20,1,20,0]
];

const demands = [0,1,1,1,1];

const vehicles = [
    {id:"V1",capacity:2},
    {id:"V2",capacity:2}
];

const baseline = {
    routes: [
        {
            id:"V1",
            capacity:2,
            load:2,
            route:[0,1,2,0],
            totalDistance:40
        },
        {
            id:"V2",
            capacity:2,
            load:2,
            route:[0,3,4,0],
            totalDistance:40
        }
    ],
    complete:true,
    unassigned:[],
    totalDistance:80
};

test("Inter-vehicle swap reduces total fleet distance", () => {

    const r = improveFleet(matrix,demands,baseline);

    assert.equal(r.totalDistance,42);
    assert.equal(r.interVehicleSavingsPercentage,47.5);
    assert.ok(r.interVehicleMoves > 0);
});

test("Vehicle capacities remain valid", () => {

    const r = improveFleet(matrix,demands,baseline);

    for (const v of r.routes) {

        assert.ok(v.load <= v.capacity);

        assert.equal(
            v.load,
            v.route.slice(1,-1).reduce(
                (sum,i) => sum + demands[i],0
            )
        );
    }
});

test("Every assigned delivery is preserved", () => {

    const r = improveFleet(matrix,demands,baseline);

    const stops = r.routes.flatMap(
        v => v.route.slice(1,-1)
    );

    assert.deepEqual(
        stops.sort((a,b) => a-b),
        [1,2,3,4]
    );
});

test("Fleet optimization never worsens baseline", () => {

    const old = advancedFleet(matrix,demands,vehicles);
    const r = optimizeFleet(matrix,demands,vehicles);

    assert.ok(r.totalDistance <= old.totalDistance);
});

test("Fleet route distances are consistent", () => {

    const r = optimizeFleet(matrix,demands,vehicles);

    for (const v of r.routes) {

        assert.equal(v.route[0],0);
        assert.equal(v.route.at(-1),0);

        assert.equal(
            v.totalDistance,
            routeDistance(matrix,v.route)
        );
    }

    assert.equal(
        r.totalDistance,
        r.routes.reduce((sum,v) => sum+v.totalDistance,0)
    );
});

test("Relocation can consolidate deliveries", () => {

    const m = [
        [0,10,10],
        [10,0,1],
        [10,1,0]
    ];

    const b = {
        routes:[
            {
                id:"V1",capacity:2,load:1,
                route:[0,1,0],totalDistance:20
            },
            {
                id:"V2",capacity:2,load:1,
                route:[0,2,0],totalDistance:20
            }
        ],
        totalDistance:40,
        complete:true,
        unassigned:[]
    };

    const r = improveFleet(m,[0,1,1],b);

    assert.equal(r.totalDistance,21);
});

test("Unassigned deliveries remain explicitly reported", () => {

    const r = optimizeFleet(
        [[0,1],[1,0]],
        [0,20],
        vehicles
    );

    assert.equal(r.complete,false);
    assert.deepEqual(r.unassigned,[1]);
});
