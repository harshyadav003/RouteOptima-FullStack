import "./responsive-pro.css";
import "./result-polish.css";
import { formatDuration } from "./formatDuration";
import { apiFetch } from "./apiFetch.js";
import { useEffect as useRestoreEffect } from "react";
import SavePlan from "./SavePlan.jsx";
import SavedPlans from "./SavedPlans.jsx";
import SchedulingFleet from "./SchedulingFleet";
import RouteAlternatives from "./RouteAlternatives";
import FleetPanel from "./FleetPanel";
import { useState, useCallback } from "react";
import MapView from "./MapView";
import AddressSearch from "./AddressSearch";

const sampleLocations = [
    { name: "Depot", lat: 52.517037, lng: 13.388860 },
    { name: "Delivery A", lat: 52.529407, lng: 13.397634 },
    { name: "Delivery B", lat: 52.523219, lng: 13.428555 },
    { name: "Delivery C", lat: 52.516300, lng: 13.377700 }
];

export default function App({ auth, workspace = "personal", restoredPlan, onPlanRestored }) {
    const [returnToDepot, setReturnToDepot] = useState(false);
    const [objective, setObjective] = useState("duration");
    const [points, setPoints] = useState([]);
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [locating, setLocating] = useState(false);

    const busy = loading || locating;

    const addPoint = useCallback((lat, lng, name) => {
        if (busy) return;

        setResult(null);
        setError("");

        setPoints(previous => {
            if (previous.length >= 25) return previous;

            return [
                ...previous,
                {
                    name: name || (previous.length === 0
                        ? "Depot"
                        : `Delivery ${previous.length}`),
                    lat,
                    lng
                }
            ];
        });
    }, [busy]);

    function useLocation() {
        if (!navigator.geolocation) {
            setError("Geolocation is not supported.");
            return;
        }

        const allowed = window.confirm(
            "Your location will center the map. Map providers receive map tile requests, and coordinates are sent to the routing service when you optimize. Continue?"
        );

        if (!allowed) return;

        setLocating(true);
        setError("");

        navigator.geolocation.getCurrentPosition(
            position => {
                setPoints([
                    {
                        name: "Current location",
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    }
                ]);
                setResult(null);
                setLocating(false);
            },
            error => {
                setError(error.message);
                setLocating(false);
            },
            { timeout: 10000, maximumAge: 0 }
        );
    }

    useRestoreEffect(() => {

        if(!restoredPlan?.input?.locations) return;

        const input = restoredPlan.input;

        setPoints(input.locations);
        setResult(null);
        setError("");
        setReturnToDepot(Boolean(input.returnToDepot));

        setObjective(
            input.objective === "duration"
                ? "duration"
                : "distance"
        );

        onPlanRestored?.();
    }, [restoredPlan]);

    async function optimize() {
        if (points.length < 2) {
            setError("Select a starting point and at least one destination.");
            return;
        }

        setLoading(true);
        setError("");
        setResult(null);

        try {
            const response = await apiFetch("/api/routes/optimize", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    locations: points,
                    includeGeometry: true,
                    returnToDepot,
                    objective
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Optimization failed");
            }

            setResult(data.data);
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    }

    function removeLast() {
        setPoints(previous => previous.slice(0, -1));
        setResult(null);
        setError("");
    }

    function reset() {
        setPoints([]);
        setResult(null);
        setError("");
    }

    function loadSample() {
        setPoints(sampleLocations);
        setResult(null);
        setError("");
    }

    return (
        <div className="app">
            <header>
                <div>
                    <h1>OptiPath</h1>
                    <p>Intelligent Route Optimization Platform</p>
                </div>
                <span className="tag">Route Planner</span>
            </header>

            <main>
                <aside>
                    <h2>Plan your journey</h2>
                    <p>Click the map to select your starting location,
                    then add your destinations.</p>

                    <button disabled={busy} onClick={useLocation}>
                        {locating ? "Locating..." : "Use current location"}
                    </button>

                    <button disabled={busy} onClick={loadSample}>
                        Load public test locations
                    </button>

                    <div className="actions">
                        <button disabled={busy || !points.length}
                            onClick={removeLast}>Undo</button>
                        <button disabled={busy}
                            onClick={reset}>Clear</button>
                    </div>

                    <AddressSearch
                        onSelect={addPoint}
                        disabled={busy || points.length >= 25}
                    />

                    <div className="route-mode">

                        <h3>Route Preference</h3>

                        <div className="fleet-input">
                            <label>
                                Optimization objective

                                <select
                                    value={objective}
                                    disabled={busy}
                                    onChange={e => {
                                        setObjective(e.target.value);
                                        setResult(null);
                                    }}
                                >
                                    <option value="duration">
                                        Minimum Driving Time
                                    </option>

                                    <option value="distance">
                                        Minimum Distance
                                    </option>
                                </select>
                            </label>
                        </div>

                        {result && result.objective && (
                            <article>
                                <p>
                                    Objective: {result.objective === "duration"
                                        ? "Minimum Driving Time"
                                        : "Minimum Distance"}
                                </p>

                                <p>
                                    Selected objective savings: {
                                        result.objectiveSavingsPercentage.toFixed(2)
                                    }%
                                </p>

                                <p>
                                    Distance savings (negative = increase): {
                                        result.savingsPercentage.toFixed(2)
                                    }%
                                </p>

                                <p>
                                    {result.optimalityVerified
                                        ? "Exact matrix optimality verified"
                                        : "Heuristic - optimality not guaranteed"}
                                </p>

                                <small>
                                    Travel time is estimated, without live traffic.
                                </small>
                            </article>
                        )}

                        <h3>Route Mode</h3>

                        <label>
                            <input
                                type="checkbox"
                                checked={returnToDepot}
                                disabled={busy}
                                onChange={e => {
                                    setReturnToDepot(e.target.checked);
                                    setResult(null);
                                }}
                            />
                            {" "}Return to starting location
                        </label>

                        <p>
                            {returnToDepot
                                ? "Round-trip route"
                                : "One-way route"}
                        </p>
                    </div>

                    <h3>Locations ({points.length}/25)</h3>

                    <div className="locations">
                        {points.map((point, index) => (
                            <div className="location" key={index}>
                                <strong>{point.name}</strong>
                                <small>
                                    {point.lat.toFixed(5)},
                                    {point.lng.toFixed(5)}
                                </small>
                            </div>
                        ))}
                    </div>

                    <button className="primary"
                        disabled={busy || points.length < 2}
                        onClick={optimize}>
                        {loading ? "Optimizing..." : "Optimize Route"}
                    </button>

                    {error && <p className="error">{error}</p>}
                </aside>

                <section>
                    <RouteAlternatives
    key={JSON.stringify([points, objective, returnToDepot, Boolean(result)])}
    objective={objective}
    returnToDepot={returnToDepot}
    disabled={busy}
                        points={points}
                        result={result}
                        onPick={addPoint}
                    />

                    {workspace === "business" && <SchedulingFleet
                        key={JSON.stringify(points)}
                        points={points}
                        disabled={busy}
                    />}

                    {result && (
                        <div className="results">
                            <h2>Optimization results</h2>

                            <div className="metrics">
                                <article>
                                    <small>Original distance</small>
                                    <h2>{(result.originalDistance / 1000)
                                        .toFixed(2)} km</h2>
                                </article>
                                <article>
                                    <small>Optimized distance</small>
                                    <h2>{(result.totalDistance / 1000)
                                        .toFixed(2)} km</h2>
                                </article>
                                <article>
                                    <small>{result.savingsPercentage < 0 ? "Distance increased" : "Distance saved"}</small>
                                    <h2 style={{color: result.savingsPercentage < 0 ? "#d97706" : "#10b981"}}>{Math.abs(result.savingsPercentage).toFixed(2)}%</h2>
                                </article>
                                <article>
                                    <small>Estimated travel time</small>
                                    <h2>{formatDuration(result.travelTimeSeconds)}</h2>
                                </article>
                            </div>

                            <p>Algorithm: {result.selectedAlgorithm}</p>

                            {["owner","personal"].includes(auth?.user?.role) && (
    <SavePlan
        token={auth.token}
        mode="single"
        input={{
            locations: points,
            returnToDepot,
            objective
        }}
        result={result}
    />
)}

<h3>Optimized journey sequence</h3>
                            <div className="sequence">
                                {result.stops.map((stop, index) => (
                                    <span key={index}>
                                        {index + 1}. {stop.name}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </section>
            </main>


        </div>
    );
}
