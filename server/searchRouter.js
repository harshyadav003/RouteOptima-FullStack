const express = require("express");
const searchPlaces = require("./geocoder");
const { searchExactPlaces } = searchPlaces;

function createSearchRouter(search = searchPlaces) {
    const router = express.Router();
    const cache = new Map();

    let lastRequest = 0;
    let inFlight = false;

    router.post("/", async (req, res) => {
        const query = req.body?.query;

        if (typeof query !== "string" ||
            query.trim().length < 3 ||
            query.length > 150) {
            return res.status(400).json({
                error: "Enter a valid place or address"
            });
        }

                const exact = req.body?.exact === true;

        const key = (exact ? "exact:" : "auto:") +
            query.trim().toLowerCase();
        const cached = cache.get(key);

        if (cached && cached.expires > Date.now()) {
            return res.json({ results: cached.results });
        }

        if (inFlight || Date.now() - lastRequest < 1500) {
            return res.status(429).json({
                error: "Please retry in a moment"
            });
        }

        inFlight = true;
        lastRequest = Date.now();

        try {
                        let results = exact
                ? await searchExactPlaces(query.trim())
                : await search(query.trim());

                        // Strict Indian PIN code filtering
            const pin = query.match(/\b[1-9]\d{5}\b/)?.[0];

            if (pin) {
                const pattern = new RegExp(`\\b${pin}\\b`);

                results = results.filter(place =>
                    pattern.test(place.name)
                );
            }

            // Remove duplicate location labels
            const seen = new Set();

            results = results.filter(place => {
                const key = place.name.toLowerCase().trim();

                if (seen.has(key)) return false;

                seen.add(key);
                return true;
            });

            if (cache.size >= 100) {
                cache.delete(cache.keys().next().value);
            }

            cache.set(key, {
                results,
                expires: Date.now() + 600000
            });

            res.json({ results });
        } catch (error) {
            res.status(502).json({
                error: "Address search unavailable"
            });
        } finally {
            inFlight = false;
        }
    });

    router.post("/mappls", async (req, res) => {
        const query = req.body?.query?.trim();

        if (!query || query.length < 3 || query.length > 150) {
            return res.status(400).json({
                error: "Invalid search query"
            });
        }

        try {
            const url = new URL(
                "https://search.mappls.com/search/places/autosuggest/json"
            );

            url.searchParams.set("query", query);
            url.searchParams.set(
                "access_token", process.env.MAPPLS_API_KEY
            );

            const response = await fetch(url, {
                signal: AbortSignal.timeout(10000)
            });

            if (!response.ok) {
                throw new Error("Search unavailable");
            }

            const data = await response.json();

            const results = (data.suggestedLocations || [])
                .filter(p => p.eLoc)
                .slice(0, 8)
                .map(p => ({
                    name: p.placeName,
                    address: p.placeAddress,
                    eLoc: p.eLoc
                }));

            res.json({ results });

        } catch {
            res.status(502).json({
                error: "Mappls search unavailable"
            });
        }
    });

    router.post("/resolve", async (req, res) => {
        const pin = req.body?.eLoc;

        if (typeof pin !== "string" ||
            !/^[A-Za-z0-9]{6}$/.test(pin)) {
            return res.status(400).json({
                error: "Invalid Mappls PIN"
            });
        }

        try {
            const url = new URL(
                `https://route.mappls.com/route/direction/route_adv/driving/${pin};${pin}`
            );

            url.searchParams.set(
                "access_token", process.env.MAPPLS_API_KEY
            );

            url.searchParams.set("overview", "false");

            const response = await fetch(url, {
                signal: AbortSignal.timeout(15000)
            });

            if (!response.ok) {
                throw new Error("Location unavailable");
            }

            const data = await response.json();
            const location = data.waypoints?.[0]?.location;

            if (data.code !== "Ok" ||
                !location ||
                !Number.isFinite(location[0]) ||
                !Number.isFinite(location[1])) {
                throw new Error("Coordinates unavailable");
            }

            res.json({
                lat: location[1],
                lng: location[0],
                accuracy: "road-snapped"
            });

        } catch {
            res.status(502).json({
                error: "Unable to locate road access point"
            });
        }
    });

    return router;
}

module.exports = createSearchRouter;
