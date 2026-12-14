const express = require("express");
const searchPlaces = require("./geocoder");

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

        const key = query.trim().toLowerCase();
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
            const results = await search(query.trim());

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

    return router;
}

module.exports = createSearchRouter;
