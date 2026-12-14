const { validateMatrix } = require("./routeUtils");

function exactPlan(matrix, returnToDepot = true) {
    validateMatrix(matrix, 0);

    if (typeof returnToDepot !== "boolean") {
        throw new Error("Invalid route mode");
    }

    const m = matrix.length - 1;

    if (m > 15) {
        throw new Error("Exact solver supports at most 15 deliveries");
    }

    if (m === 0) {
        return {
            route: returnToDepot ? [0, 0] : [0],
            totalCost: 0
        };
    }

    const size = 1 << m;

    const dp = new Float64Array(size * m)
        .fill(Infinity);

    const parent = new Int16Array(size * m)
        .fill(-1);

    for (let j = 0; j < m; j++) {
        dp[(1 << j) * m + j] = matrix[0][j + 1];
    }

    for (let mask = 1; mask < size; mask++) {

        for (let j = 0; j < m; j++) {

            if (!(mask & (1 << j))) continue;

            const cost = dp[mask * m + j];

            if (!Number.isFinite(cost)) continue;

            for (let k = 0; k < m; k++) {

                if (mask & (1 << k)) continue;

                const next = mask | (1 << k);
                const idx = next * m + k;

                const candidate =
                    cost + matrix[j + 1][k + 1];

                if (candidate < dp[idx]) {
                    dp[idx] = candidate;
                    parent[idx] = j;
                }
            }
        }
    }

    let mask = size - 1;
    let last = -1;
    let totalCost = Infinity;

    for (let j = 0; j < m; j++) {

        const cost = dp[mask * m + j] +
            (returnToDepot ? matrix[j + 1][0] : 0);

        if (cost < totalCost) {
            totalCost = cost;
            last = j;
        }
    }

    if (last === -1) {
        throw new Error("No finite route cost");
    }

    const stops = [];

    while (last !== -1) {
        stops.push(last + 1);

        const prev = parent[mask * m + last];

        mask ^= 1 << last;
        last = prev;
    }

    const route = [0, ...stops.reverse()];

    if (returnToDepot) {
        route.push(0);
    }

    return { route, totalCost };
}

module.exports = exactPlan;
