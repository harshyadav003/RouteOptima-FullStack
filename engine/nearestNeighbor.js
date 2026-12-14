const { validateMatrix, routeDistance } = require("./routeUtils");

function nearestNeighbor(matrix, start = 0) {
    validateMatrix(matrix, start);

    const n = matrix.length;
    const visited = new Array(n).fill(false);
    const route = [start];

    let current = start;
    visited[start] = true;

    for (let i = 1; i < n; i++) {
        let nearest = -1;
        let minDistance = Infinity;

        for (let j = 0; j < n; j++) {
            if (!visited[j] && matrix[current][j] < minDistance) {
                nearest = j;
                minDistance = matrix[current][j];
            }
        }

        visited[nearest] = true;
        route.push(nearest);
        current = nearest;
    }

    route.push(start);

    return {
        route,
        totalDistance: routeDistance(matrix, route)
    };
}

module.exports = nearestNeighbor;
