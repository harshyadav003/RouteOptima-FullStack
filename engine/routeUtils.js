function validateMatrix(matrix, start) {
    if (!Array.isArray(matrix) || matrix.length === 0) {
        throw new Error("Distance matrix cannot be empty");
    }

    const n = matrix.length;

    if (!Number.isInteger(start) || start < 0 || start >= n) {
        throw new Error("Invalid starting location");
    }

    for (let i = 0; i < n; i++) {
        const row = matrix[i];

        if (!Array.isArray(row) || row.length !== n) {
            throw new Error("Distance matrix must be square");
        }

        for (let j = 0; j < n; j++) {
            if (!Number.isFinite(row[j]) || row[j] < 0) {
                throw new Error("Distances must be finite and non-negative");
            }

            if (i === j && row[j] !== 0) {
                throw new Error("Diagonal distances must be zero");
            }
        }
    }
}

function routeDistance(matrix, route) {
    let total = 0;

    for (let i = 1; i < route.length; i++) {
        total += matrix[route[i - 1]][route[i]];
    }

    return total;
}

module.exports = { validateMatrix, routeDistance };
