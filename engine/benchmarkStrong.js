const planRoute = require("./strongPlanner");
const exactPlan = require("./exactPlanner");
const { routeDistance } = require("./routeUtils");
const { performance } = require("node:perf_hooks");
const assert = require("node:assert/strict");

function createMatrix(n, seed) {
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    const matrix = Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (_, j) =>
            i === j ? 0 : 100 + Math.floor(random() * 9900)
        )
    );

    // Produce consistent directed shortest-path costs.
    for (let k = 0; k < n; k++) {
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                matrix[i][j] = Math.min(
                    matrix[i][j],
                    matrix[i][k] + matrix[k][j]
                );
            }
        }
    }

    return matrix;
}

function average(values) {
    return values.reduce((a, b) => a + b, 0) / values.length;
}

function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
}

const rows = [];

for (const deliveries of [5, 10, 15, 24]) {
    for (const closed of [false, true]) {
        const heuristicTimes = [];
        const exactTimes = [];
        const gaps = [];
        const savings = [];

        for (let trial = 1; trial <= 5; trial++) {
            const matrix = createMatrix(
                deliveries + 1,
                deliveries * 100 + trial
            );

            const costs = closed
                ? matrix
                : matrix.map(row =>
                    row.map((v, j) => j === 0 ? 0 : v)
                );

            const start = performance.now();

            const heuristic = planRoute(costs);

            const route = closed
                ? heuristic.route
                : heuristic.route.slice(0, -1);

            heuristicTimes.push(performance.now() - start);

            assert.equal(route[0], 0);

            assert.deepEqual(
                route.slice(1, closed ? -1 : undefined)
                    .sort((a, b) => a - b),
                Array.from(
                    { length: deliveries },
                    (_, i) => i + 1
                )
            );

            if (closed) assert.equal(route.at(-1), 0);

            const cost = routeDistance(matrix, route);

            assert.ok(cost <= heuristic.originalDistance);

            savings.push(
                (heuristic.originalDistance - cost)
                / heuristic.originalDistance * 100
            );

            if (deliveries <= 15) {
                const exactStart = performance.now();

                const exact = exactPlan(matrix, closed);

                exactTimes.push(
                    performance.now() - exactStart
                );

                assert.ok(cost >= exact.totalCost);

                gaps.push(
                    (cost - exact.totalCost)
                    / exact.totalCost * 100
                );
            }
        }

        rows.push({
            Deliveries: deliveries,
            Mode: closed ? "Round-trip" : "One-way",
            HeuristicMs: median(heuristicTimes).toFixed(3),
            ExactMs: exactTimes.length
                ? median(exactTimes).toFixed(3) : "N/A",
            AvgSavings: average(savings).toFixed(2) + "%",
            AvgGap: gaps.length
                ? average(gaps).toFixed(2) + "%" : "N/A",
            MaxGap: gaps.length
                ? Math.max(...gaps).toFixed(2) + "%" : "N/A"
        });
    }
}

console.log("===== RouteOptima Advanced Heuristic Benchmark =====");
console.log("40 reproducible synthetic datasets");
console.table(rows);
console.log("All benchmark assertions passed.");

