import { apiFetch } from "./apiFetch.js";
import { setupMap } from "./mapTools";
import { useState, useEffect, useRef } from "react";
import L from "leaflet";

const COLORS = [
    "#2563eb", "#16a34a", "#dc2626", "#9333ea",
    "#d97706", "#0891b2", "#db2777", "#64748b"
];

function FleetMap({ points, result }) {
    const container = useRef(null);

    useEffect(() => {
        const map = L.map(container.current)
            .setView([52.52, 13.40], 12);

        setupMap(map);

        const layers = L.featureGroup().addTo(map);

        result.routes.forEach((vehicle, index) => {
            const color = COLORS[index];

            if (vehicle.geometry) {
                L.geoJSON(vehicle.geometry, {
                    style: {
                        color,
                        weight: 5,
                        opacity: 0.85
                    }
                }).addTo(layers);
            }

            vehicle.route.slice(1, -1).forEach((stop, order) => {
                const point = points[stop];

                L.circleMarker([point.lat, point.lng], {
                    radius: 9,
                    color: "white",
                    weight: 2,
                    fillColor: color,
                    fillOpacity: 1
                })
                .bindTooltip(
                    `V${index + 1} - Stop ${order + 1}`,
                    { permanent: true }
                )
                .addTo(layers);
            });
        });

        const depot = points[0];

        L.circleMarker([depot.lat, depot.lng], {
            radius: 12,
            color: "white",
            weight: 3,
            fillColor: "#111827",
            fillOpacity: 1
        })
        .bindTooltip("Depot", { permanent: true })
        .addTo(layers);

        result.unassigned.forEach(index => {
            const point = points[index];

            L.circleMarker([point.lat, point.lng], {
                radius: 10,
                color: "#f59e0b",
                weight: 3,
                fillOpacity: 0.5
            })
            .bindTooltip("Unassigned")
            .addTo(layers);
        });

        map.fitBounds(layers.getBounds(), {
            padding: [40, 40],
            maxZoom: 15
        });

        return () => map.remove();

    }, [points, result]);

    return <div ref={container} className="map" />;
}

export default function FleetPanel({ points, disabled }) {
    const [capacities, setCapacities] =
        useState(["30", "25"]);

    const [weights, setWeights] =
        useState(() => points.slice(1).map(() => ""));

    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const busy = loading || disabled;

    function updateCapacity(index, value) {
        setCapacities(previous =>
            previous.map((v, i) => i === index ? value : v)
        );

        setResult(null);
    }

    function updateWeight(index, value) {
        setWeights(previous =>
            previous.map((v, i) => i === index ? value : v)
        );

        setResult(null);
    }

    async function optimizeFleet() {
        setError("");
        setResult(null);

        const demands = [0, ...weights.map(Number)];

        const vehicles = capacities.map((capacity, index) => ({
            id: `Vehicle ${index + 1}`,
            capacity: Number(capacity)
        }));

        const validNumber = value =>
            Number.isSafeInteger(value) && value > 0;

        if (points.length < 2) {
            setError("Add a depot and at least one delivery.");
            return;
        }

        if (!demands.slice(1).every(validNumber)) {
            setError("Enter valid positive integer delivery weights.");
            return;
        }

        if (!vehicles.every(v => validNumber(v.capacity))) {
            setError("Enter valid positive integer vehicle capacities.");
            return;
        }

        setLoading(true);

        try {
            const response = await apiFetch("/api/fleet/optimize", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    locations: points,
                    demands,
                    vehicles,
                    includeGeometry: true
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

    return (
        <section className="fleet-panel">

            <h2>Fleet Optimization</h2>
            <p>Configure vehicles and delivery weights.</p>

            <h3>Vehicles ({capacities.length}/8)</h3>

            {capacities.map((capacity, index) => (
                <div className="fleet-input" key={index}>
                    <label>
                        Vehicle {index + 1} capacity (kg)

                        <input
                            type="number"
                            min="1"
                            step="1"
                            value={capacity}
                            disabled={busy}
                            onChange={e =>
                                updateCapacity(index, e.target.value)
                            }
                        />
                    </label>

                    <button
                        type="button"
                        disabled={busy || capacities.length === 1}
                        onClick={() => {
                            setCapacities(previous =>
                                previous.filter((_, i) => i !== index)
                            );
                            setResult(null);
                        }}
                    >
                        Remove
                    </button>
                </div>
            ))}

            <button
                type="button"
                disabled={busy || capacities.length >= 8}
                onClick={() => {
                    setCapacities(previous => [...previous, "25"]);
                    setResult(null);
                }}
            >
                Add Vehicle
            </button>

            <h3>Delivery Weights</h3>

            {points.slice(1).map((point, index) => (
                <div className="fleet-input" key={index}>
                    <label>
                        {point.name} (kg)

                        <input
                            type="number"
                            min="1"
                            step="1"
                            value={weights[index]}
                            disabled={busy}
                            onChange={e =>
                                updateWeight(index, e.target.value)
                            }
                        />
                    </label>
                </div>
            ))}

            <button
                type="button"
                disabled={busy || points.length < 2}
                onClick={optimizeFleet}
            >
                {loading ? "Optimizing Fleet..." : "Optimize Fleet"}
            </button>

            {error && <p className="error">{error}</p>}

            {result && (
                <div className="fleet-results">

                    <h3>Fleet Results</h3>

                    <div className="metrics">
                        <article>
                            Total Fleet Distance
                            <h2>
                                {(result.totalDistance / 1000).toFixed(2)} km
                            </h2>
                        </article>

                        <article>
                            Assigned Deliveries
                            <h2>
                                {result.assignedCount}/{points.length - 1}
                            </h2>
                        </article>

                        <article>
                            Vehicles Used
                            <h2>{result.vehiclesUsed}</h2>
                        </article>

                        <article>
                            Unassigned Orders
                            <h2>{result.unassigned.length}</h2>
                        </article>
                    </div>

                    {result.routes.map((vehicle, index) => (
                        <article
                            className="vehicle-result"
                            key={vehicle.id}
                            style={{
                                borderLeft: `5px solid ${COLORS[index]}`
                            }}
                        >
                            <h3>{vehicle.id}</h3>

                            <p>
                                Load: {vehicle.load}/{vehicle.capacity} kg
                            </p>

                            <progress
                                value={vehicle.load}
                                max={vehicle.capacity}
                            />

                            <p>
                                Utilization: {vehicle.utilization.toFixed(2)}%
                            </p>

                            <p>
                                Distance: {(vehicle.totalDistance / 1000).toFixed(2)} km
                            </p>

                            <p>
                                Estimated Driving Time:
                                {" "}
                                {(vehicle.travelTimeSeconds / 60).toFixed(2)} min
                            </p>

                            <p>
                                {vehicle.active
                                    ? vehicle.stops.map(s => s.name).join(" -> ")
                                    : "Vehicle unused"}
                            </p>

                            {vehicle.geometryWarning &&
                                <p className="error">
                                    {vehicle.geometryWarning}
                                </p>
                            }
                        </article>
                    ))}

                    {!result.complete && (
                        <div className="error">
                            <h3>Unassigned Deliveries</h3>

                            {result.unassignedStops.map((stop, index) => (
                                <p key={index}>{stop.name}</p>
                            ))}
                        </div>
                    )}

                    <h3>Fleet Route Map</h3>

                    <FleetMap points={points} result={result} />

                </div>
            )}

        </section>
    );
}


