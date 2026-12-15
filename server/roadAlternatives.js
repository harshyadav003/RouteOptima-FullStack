async function getAlternatives(locations, fetcher = fetch) {
    const coordinates = locations
        .map(p => `${p.lng},${p.lat}`)
        .join(";");

    const url =
        `https://route.mappls.com/route/direction/route_adv/driving/${coordinates}` +
        "?alternatives=true&overview=full&geometries=geojson&steps=false";

    const key = process.env.MAPPLS_API_KEY;
    if (!key) throw new Error("Mappls API key missing");

    const response = await fetcher(url + "&access_token=" + encodeURIComponent(key), {
        signal: AbortSignal.timeout(20000)
    });

    const data = await response.json();

    if (data.code === "NoRoute") return [];

    if (!response.ok ||
        data.code !== "Ok" ||
        !Array.isArray(data.routes)) {
        throw new Error("Routing service unavailable");
    }

    const seen = new Set();
    const routes = [];

    for (const route of data.routes) {
        if (
            !Number.isFinite(route.distance) ||
            route.distance < 0 ||
            !Number.isFinite(route.duration) ||
            route.duration < 0 ||
            route.geometry?.type !== "LineString" ||
            !Array.isArray(route.geometry.coordinates) ||
            route.geometry.coordinates.length < 2 ||
            !route.geometry.coordinates.every(p =>
                Array.isArray(p) &&
                p.length >= 2 &&
                Number.isFinite(p[0]) &&
                Number.isFinite(p[1])
            )
        ) continue;

        const key = JSON.stringify(route.geometry.coordinates);

        if (seen.has(key)) continue;

        seen.add(key);

        routes.push({
            id: routes.length + 1,
            distanceMeters: route.distance,
            durationSeconds: route.duration,
            geometry: route.geometry
        });
    }

    if (!routes.length) {
        throw new Error("Invalid routing response");
    }

    return routes;
}

module.exports = getAlternatives;
