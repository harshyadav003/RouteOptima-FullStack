import { apiFetch } from "./apiFetch.js";
import { useState } from "react";

export default function AddressSearch({ onSelect, disabled }) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function search(event) {
        event.preventDefault();

        if (disabled || loading) return;

        if (query.trim().length < 3) {
            setError("Enter at least 3 characters.");
            return;
        }

        setLoading(true);
        setError("");
        setResults([]);

        try {
            const response = await apiFetch("/api/locations/search", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    query: query.trim()
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Search failed");
            }

            setResults(data.results);

            if (data.results.length === 0) {
                setError("No matching locations found.");
            }
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    }

    function selectLocation(place) {
        onSelect(place.lat, place.lng, place.name);
        setResults([]);
        setQuery("");
        setError("");
    }

    return (
        <div className="address-search">
            <h3>Search location</h3>

            <div className="address-search-controls">
                <input
                    type="text"
                    aria-label="Search place or address"
                    placeholder="Enter place or address"
                    value={query}
                    maxLength={150}
                    onKeyDown={event => {
                        if (event.key === "Enter") {
                            event.preventDefault();
                            event.stopPropagation();
                            search(event);
                        }
                    }}
                    disabled={disabled || loading}
                    onChange={e => {
                        setQuery(e.target.value);
                        setResults([]);
                        setError("");
                    }}
                />

                <button type="button" onClick={search} disabled={disabled || loading}>
                    {loading ? "Searching..." : "Search"}
                </button>
            </div>

            {error && <p className="error">{error}</p>}

            {results.map((place, index) => (
                <button
                    key={index}
                    type="button"
                    disabled={disabled}
                    onClick={() => selectLocation(place)}
                >
                    {place.name}
                </button>
            ))}
        </div>
    );
}


