async function searchPlaces(query) {
    const base = process.env.PHOTON_BASE_URL ||
        "https://photon.komoot.io";

    const url = new URL("/api/", base);

    url.searchParams.set("q", query);
    url.searchParams.set("limit", "5");

    const response = await fetch(url, {
        signal: AbortSignal.timeout(10000),
        headers: {
            "User-Agent": "RouteOptima-Development/1.0"
        }
    });

    if (!response.ok) {
        throw new Error("Geocoding service unavailable");
    }

    const data = await response.json();

    if (!Array.isArray(data.features)) {
        throw new Error("Invalid geocoding response");
    }

    return data.features
        .filter(item =>
            item.geometry?.type === "Point" &&
            Number.isFinite(item.geometry.coordinates?.[0]) &&
            Number.isFinite(item.geometry.coordinates?.[1])
        )
        .map(item => {
            const p = item.properties || {};

            const label = [...new Set([
                p.name, p.street, p.city,
                p.state, p.country
            ].filter(Boolean))].join(", ");

            return {
                name: label.slice(0, 100) || "Selected location",
                lat: item.geometry.coordinates[1],
                lng: item.geometry.coordinates[0]
            };
        });
}

module.exports = searchPlaces;
