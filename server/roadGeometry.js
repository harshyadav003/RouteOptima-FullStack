async function getRoadGeometry(stops) {
    const coordinates = stops
        .map(point => `${point.lng},${point.lat}`)
        .join(";");

    const url =
        `https://router.project-osrm.org/route/v1/driving/${coordinates}` +
        "?overview=full&geometries=geojson&steps=false&continue_straight=false";

    const response = await fetch(url, {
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
