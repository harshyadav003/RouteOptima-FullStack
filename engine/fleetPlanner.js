const { validateMatrix, routeDistance } = require("./routeUtils");

function planFleet(matrix, demands, vehicles) {
    validateMatrix(matrix, 0);

    const n = matrix.length;

    if (
        !Array.isArray(demands) ||
        demands.length !== n ||
        demands[0] !== 0 ||
        demands.some(d => !Number.isSafeInteger(d) || d < 0)
    ) {
        throw new Error("Invalid demands");
    }

    if (
        !Array.isArray(vehicles) ||
        vehicles.length === 0 ||
        vehicles.some(v =>
            !v ||
            typeof v.id !== "string" ||
            !v.id.trim() ||
            !Number.isSafeInteger(v.capacity) ||
            v.capacity <= 0
        ) ||
        new Set(vehicles.map(v => v.id)).size !== vehicles.length
    ) {
        throw new Error("Invalid vehicles");
    }

    const fleet = vehicles.map(v => ({
        id: v.id,
        capacity: v.capacity,
        load: 0,
        route: [0, 0]
    }));

    const pending = Array.from(
        { length: n - 1 },
        (_, i) => i + 1
    ).sort((a, b) => demands[b] - demands[a] || a - b);

    const unassigned = [];

    for (const stop of pending) {
        let best = null;

        for (const v of fleet) {
            if (demands[stop] > v.capacity - v.load) {
                continue;
            }

            for (let i = 0; i < v.route.length - 1; i++) {
                const a = v.route[i];
                const b = v.route[i + 1];

                const extra =
                    matrix[a][stop] +
                    matrix[stop][b] -
                    matrix[a][b];

                if (!best || extra < best.extra) {
                    best = {
                        v,
                        index: i + 1,
                        extra
                    };
                }
            }
        }

        if (!best) {
            unassigned.push(stop);
            continue;
        }

        best.v.route.splice(best.index, 0, stop);
        best.v.load += demands[stop];
    }

    const routes = fleet.map(v => ({
        ...v,
        totalDistance: routeDistance(matrix, v.route)
    }));

    return {
        routes,
        unassigned,
        totalDistance: routes.reduce(
            (sum, v) => sum + v.totalDistance, 0
        ),
        complete: unassigned.length === 0
    };
}

module.exports = planFleet;
