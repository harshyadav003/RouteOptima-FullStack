const { validateMatrix } = require("../engine/routeUtils");

async function getRoadMatrix(locations) {
    if (!Array.isArray(locations) ||
        locations.length < 2 || locations.length > 25) {
        throw new Error("Provide 2 to 25 locations");
    }

    for (const point of locations) {
        if (!point ||
            !Number.isFinite(point.lat) ||
            !Number.isFinite(point.lng) ||
            Math.abs(point.lat) > 90 ||
            Math.abs(point.lng) > 180) {
            throw new Error("Invalid coordinates");
        }
    }

    const coordinates = locations
        .map(point => `${point.lng},${point.lat}`)
        .join(";");

    const url =
        `https://router.project-osrm.org/table/v1/driving/${coordinates}` +
        "?annotations=distance,duration";

    const response = await fetch(url, {
        signal: AbortSignal.timeout(20000),
        headers: {
            "User-Agent": "RouteOptima-Development/1.0"
        }
    });

    if (!response.ok) {
        throw new Error(`Routing API error: ${response.status}`);
    }

    const data = await response.json();

    if (data.code !== "Ok") {
        throw new Error(data.message || data.code);
    }

    validateMatrix(data.distances, 0);
    validateMatrix(data.durations, 0);

    if (data.distances.length !== locations.length ||
        data.durations.length !== locations.length) {
        throw new Error("Unexpected matrix size");
    }

    return {
        distances: data.distances,
        durations: data.durations
    };
}

module.exports = getRoadMatrix;
