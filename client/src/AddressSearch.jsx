import { useEffect, useState } from "react";
import { apiFetch } from "./apiFetch";

export default function AddressSearch({ onSelect, disabled }) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [selecting, setSelecting] = useState(false);
    const [coordinates, setCoordinates] = useState("");

    useEffect(() => {
        if (query.trim().length < 3 || disabled || selecting) {
            setResults([]);
            setLoading(false);
            return;
        }

        const controller = new AbortController();

        const timer = setTimeout(async () => {
            setLoading(true);
            setError("");

            try {
                const response = await apiFetch(
                    "/api/locations/search/mappls",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        signal: controller.signal,
                        body: JSON.stringify({ query })
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || "Search failed");
                }

                if (!controller.signal.aborted) {
                    setResults(data.results || []);
                }

            } catch (e) {
                if (!controller.signal.aborted) {
                    setError(e.message);
                    setResults([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 600);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };

    }, [query, disabled, selecting]);

    async function selectPlace(place) {
        if (disabled || selecting) return;

        setSelecting(true);
        setError("");
        setResults([]);

        try {
            const response = await apiFetch(
                "/api/locations/search/resolve",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        eLoc: place.eLoc
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Location unavailable");
            }

            if (!Number.isFinite(data.lat) ||
                !Number.isFinite(data.lng)) {
                throw new Error("Invalid coordinates");
            }

            onSelect(
                data.lat,
                data.lng,
                `${place.name}, ${place.address}`.slice(0, 100)
            );

            setQuery("");

        } catch (e) {
            setError(e.message);
        } finally {
            setSelecting(false);
        }
    }

    function addCoordinates() {
        if (disabled || selecting) return;

        const match = coordinates.trim().match(
            /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/
        );

        if (!match) {
            setError("Enter valid latitude and longitude.");
            return;
        }

        const lat = Number(match[1]);
        const lng = Number(match[2]);

        if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
            setError("Invalid coordinates.");
            return;
        }

        onSelect(lat, lng, `${lat}, ${lng}`);
        setCoordinates("");
        setError("");
    }

    return (
        <div className="address-search">
            <h3>Search location</h3>

            <input
                value={query}
                disabled={disabled || selecting}
                placeholder="Search address, city or PIN code..."
                onChange={e => {
                    setQuery(e.target.value);
                    setResults([]);
                }}
                onKeyDown={e => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        if (results.length) selectPlace(results[0]);
                    }
                }}
                style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 8
                }}
            />

            {loading && <small>Searching...</small>}
            {selecting && <small>Locating address...</small>}

            {results.length > 0 && (
                <div style={{
                    maxHeight: 300,
                    overflowY: "auto",
                    border: "1px solid #94a3b8",
                    borderRadius: 8,
                    marginTop: 5
                }}>
                    {results.map(place => (
                        <button
                            type="button"
                            key={place.eLoc}
                            onClick={() => selectPlace(place)}
                            style={{
                                display: "block",
                                width: "100%",
                                textAlign: "left",
                                padding: 12,
                                background: "transparent",
                                color: "inherit",
                                border: 0,
                                borderBottom: "1px solid #94a3b8",
                                cursor: "pointer"
                            }}
                        >
                            <strong>{place.name}</strong>
                            <div style={{
                                fontSize: 12,
                                opacity: 0.75
                            }}>
                                {place.address}
                            </div>
                        </button>
                    ))}
                </div>
            )}

            <details style={{ marginTop: 12 }}>
                <summary>Enter coordinates manually</summary>
                <div className="address-search-controls">
                    <input
                        value={coordinates}
                        disabled={disabled || selecting}
                        placeholder="Latitude, Longitude"
                        onChange={e => setCoordinates(e.target.value)}
                    />
                    <button
                        type="button"
                        disabled={disabled || selecting}
                        onClick={addCoordinates}
                    >
                        Add
                    </button>
                </div>
            </details>

            {error && <p role="alert">{error}</p>}
        </div>
    );
}
