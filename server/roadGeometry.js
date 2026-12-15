async function getRoadGeometry(stops) {
    const coordinates = stops
        .map(point => `${point.lng},${point.lat}`)
        .join(";");

    const url =
        `https://route.mappls.com/route/direction/route_adv/driving/${coordinates}` +
        "?overview=full&geometries=geojson&steps=false";

    const key = process.env.MAPPLS_API_KEY;
    if (!key) throw new Error("Mappls API key missing");

    const response = await fetch(url + "&access_token=" + encodeURIComponent(key), {
        signal: AbortSignal.timeout(20000)
    });

    if (!response.ok) {
        throw new Error("Road geometry service unavailable");
    }

    const data = await response.json();
    const route = data.routes?.[0];

    if (data.code !== "Ok" ||
        route?.geometry?.type !== "LineString" ||
        !Array.isArray(route.geometry.coordinates) ||
        route.geometry.coordinates.length < 2 ||
        !Number.isFinite(route.distance) ||
        !Number.isFinite(route.duration)) {
        throw new Error("Road geometry not found");
    }

    return {
        geometry: route.geometry,
        distance: route.distance,
        duration: route.duration
    };
}

module.exports = getRoadGeometry;
