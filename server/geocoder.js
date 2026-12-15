async function searchPlaces(query) {
    const base = process.env.PHOTON_BASE_URL ||
        "https://photon.komoot.io";

    const url = new URL("/api/", base);

    url.searchParams.set("q", query);
    url.searchParams.set("limit", "8");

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
                p.name, p.postcode, p.housenumber, p.street, p.locality, p.district, p.city, p.county,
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


async function searchExactPlaces(query) {
    const base = process.env.NOMINATIM_BASE_URL ||
        "https://nominatim.openstreetmap.org";

    const url = new URL("/search", base);

    url.searchParams.set("q", query);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("countrycodes", "in");
    url.searchParams.set("limit", "8");

    const response = await fetch(url, {
        signal: AbortSignal.timeout(10000),
        headers: {
            "User-Agent": "OptiPath/1.0 (https://routeoptima-platform.vercel.app)",
            "Accept": "application/json"
        }
    });

    if (!response.ok) {
        throw new Error("Exact location search unavailable");
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
        throw new Error("Invalid search response");
    }

    return data.map(place => ({
                name: [...new Set([
            place.name || place.display_name,
            place.address?.postcode,
            place.address?.city || place.address?.town || place.address?.village,
            place.address?.state,
            place.address?.country
        ].filter(Boolean))].join(", ").slice(0, 100),
        lat: Number(place.lat),
        lng: Number(place.lon)
    })).filter(place =>
        Number.isFinite(place.lat) &&
        Number.isFinite(place.lng)
    );
}

module.exports.searchExactPlaces = searchExactPlaces;
