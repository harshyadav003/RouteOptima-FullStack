const planFleet = require("./fleetPlanner");
const exactPlan = require("./exactPlanner");
const strongPlanner = require("./strongPlanner");
const { routeDistance } = require("./routeUtils");

function recoverAllocation(demands, vehicles, maxStates) {
    const pending = demands
        .map((_, i) => i)
        .slice(1)
        .sort((a,b) => demands[b] - demands[a] || a-b);

    const remaining = vehicles.map(v => v.capacity);
    const assigned = vehicles.map(() => []);

    let states = 0;
    let exhausted = false;

    function search(index) {
        if (index === pending.length) return true;

        if (states >= maxStates) {
            exhausted = true;
            return false;
        }

        states++;

        const stop = pending[index];
        const weight = demands[stop];
        const seen = new Set();

        for (let v = 0; v < vehicles.length; v++) {

            if (remaining[v] < weight ||
                seen.has(remaining[v])) continue;

            seen.add(remaining[v]);

            remaining[v] -= weight;
            assigned[v].push(stop);

            if (search(index + 1)) return true;

            assigned[v].pop();
            remaining[v] += weight;

            if (exhausted) return false;
        }

        return false;
    }

    const found = search(0);

    return {
        assigned: found ? assigned : null,
        status: found ? "found" :
            exhausted ? "limit-reached" : "infeasible",
        states
    };
}

function optimizeVehicle(matrix, route) {
    if (route.length <= 3) return route;

    const stops = route.slice(0, -1);

    const localMatrix = stops.map(i =>
        stops.map(j => matrix[i][j])
    );

    const optimized = stops.length - 1 <= 15
        ? exactPlan(localMatrix, true)
        : strongPlanner(localMatrix);

    const candidate = optimized.route.map(i => stops[i]);

    return routeDistance(matrix, candidate) <
        routeDistance(matrix, route)
        ? candidate : route;
}

function advancedFleetPlanner(
    matrix, demands, vehicles, maxStates = 50000
) {
    if (!Number.isSafeInteger(maxStates) || maxStates < 1) {
        throw new Error("Invalid search budget");
    }

    const baseline = planFleet(matrix, demands, vehicles);

    let routes = baseline.routes;
    let unassigned = baseline.unassigned;
    let capacitySearch = "not-needed";
    let searchStates = 0;

    if (!baseline.complete) {
        const recovery = recoverAllocation(
            demands, vehicles, maxStates
        );

        capacitySearch = recovery.status;
        searchStates = recovery.states;

        if (recovery.assigned) {
            routes = vehicles.map((v,i) => ({
                id: v.id,
                capacity: v.capacity,
                load: recovery.assigned[i].reduce(
                    (sum,j) => sum + demands[j], 0
                ),
                route: [0, ...recovery.assigned[i], 0]
            }));

            unassigned = [];
        }
    }

    routes = routes.map(v => {
        const route = optimizeVehicle(matrix, v.route);

        return {
            ...v,
            route,
            totalDistance: routeDistance(matrix, route)
        };
    });

    return {
        routes,
        unassigned,
        complete: unassigned.length === 0,

        totalDistance: routes.reduce(
            (sum,v) => sum + v.totalDistance, 0
        ),

        baselineDistance: baseline.totalDistance,
        baselineUnassigned: baseline.unassigned.length,
        capacitySearch,
        searchStates
    };
}

module.exports = advancedFleetPlanner;
