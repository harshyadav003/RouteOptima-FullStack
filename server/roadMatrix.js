const { validateMatrix } = require("../engine/routeUtils");

async function getRoadMatrix(locations) {
    if (!Array.isArray(locations) ||
        locations.length < 2 ||
        locations.length > 25) {
        throw new Error("Provide 2 to 25 locations");
    }

    const key = process.env.MAPPLS_API_KEY;

    if (!key) {
        throw new Error("Mappls API key missing");
    }

    for (const p of locations) {
        if (!p ||
            !Number.isFinite(p.lat) ||
            !Number.isFinite(p.lng) ||
            Math.abs(p.lat) > 90 ||
            Math.abs(p.lng) > 180) {
            throw new Error("Invalid coordinates");
        }
    }

    const coordinates = locations
        .map(p => `${p.lng},${p.lat}`)
        .join(";");

    const indexes = locations
        .map((_, i) => i)
        .join(";");

    const url = new URL(
        `https://route.mappls.com/route/dm/distance_matrix/driving/${coordinates}`
    );

    url.searchParams.set("access_token", key);
    url.searchParams.set("sources", indexes);
    url.searchParams.set("destinations", indexes);

    const response = await fetch(url, {
        signal: AbortSignal.timeout(20000)
    });

    if (!response.ok) {
        throw new Error(`Mappls Matrix HTTP ${response.status}`);
    }

    const body = await response.json();
    const data = body.results;

    if (data?.code !== "Ok") {
        throw new Error("Invalid Mappls matrix response");
    }

    validateMatrix(data.distances, 0);
    validateMatrix(data.durations, 0);

    const n = locations.length;

    if (data.distances.length !== n ||
        data.durations.length !== n ||
        data.distances.some(row => row.length !== n) ||
        data.durations.some(row => row.length !== n)) {
        throw new Error("Unexpected matrix size");
    }

    return {
        distances: data.distances,
        durations: data.durations
    };
}

module.exports = getRoadMatrix;
