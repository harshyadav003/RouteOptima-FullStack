import { apiFetch } from "./apiFetch.js";
import { useState, useEffect, useRef } from "react";
import MapView from "./MapView";

export default function RouteAlternatives({
    points,
    result,
    onPick,
    objective,
    returnToDepot,
    disabled
}) {
    const [data, setData] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const controller = useRef(null);

    useEffect(() => {
        return () => controller.current?.abort();
    }, []);

    const eligible =
        points.length === 2 && !returnToDepot;

    async function compareRoutes() {
        if (!eligible || loading || disabled) return;

        controller.current?.abort();

        const request = new AbortController();
        controller.current = request;

        setLoading(true);
        setError("");
        setData(null);
        setSelectedId(null);

        try {
            const response = await apiFetch(
                "/api/routes/alternatives",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ locations: points }),
                    signal: request.signal
                }
            );

            const body = await response.json();

            if (!response.ok) {
                throw new Error(body.error || "Search failed");
            }

            setData(body.data);

            setSelectedId(
                objective === "duration"
                    ? body.data.fastestRouteId
                    : body.data.shortestRouteId
            );

        } catch (error) {
            if (!request.signal.aborted) {
                setError(error.message);
            }
        } finally {
            if (!request.signal.aborted) {
                setLoading(false);
            }
        }
    }

    const selected = data?.routes.find(
        route => route.id === selectedId
    );

    const mapResult = selected
        ? {
            ...result,
            route: [0, 1],
            geometry: selected.geometry
        }
        : result;

    const alternativeGeometries =
        data?.routes
            .filter(route => route.id !== selectedId)
            .map(route => route.geometry) || [];

    return (
        <>
            <MapView
                points={points}
                result={mapResult}
                onPick={onPick}
                alternativeGeometries={alternativeGeometries}
                comparisonActive={Boolean(selected)}
            />

            {eligible && (
                <section className="fleet-panel">

                    <h2>Compare Road Routes</h2>

                    <button
                        type="button"
                        disabled={disabled || loading}
                        onClick={compareRoutes}
                    >
                        {loading
                            ? "Finding routes..."
                            : "Find Alternative Routes"}
                    </button>

                    {error && <p className="error">{error}</p>}

                    {data && (
                        <>
                            <h3>
                                Available Routes: {data.routeCount}
                            </h3>

                            {!data.alternativeAvailable && (
                                <p>
                                    Only one road route available.
                                </p>
                            )}

                            {data.routes.map(route => (
                                <article
                                    key={route.id}
                                    className="vehicle-result"
                                    style={{
                                        borderLeft: route.id === selectedId
                                            ? "5px solid #2563eb"
                                            : "5px solid #94a3b8"
                                    }}
                                >
                                    <h3>
                                        Route {route.id}
                                        {route.id === selectedId
                                            ? " - Selected"
                                            : ""}
                                    </h3>

                                    {route.id === data.fastestRouteId && (
                                        <p>Fastest returned route</p>
                                    )}

                                    {route.id === data.shortestRouteId && (
                                        <p>Shortest returned route</p>
                                    )}

                                    <p>
                                        Distance: {
                                            (route.distanceMeters / 1000)
                                                .toFixed(2)
                                        } km
                                    </p>

                                    <p>
                                        Estimated time: {
                                            (route.durationSeconds / 60)
                                                .toFixed(2)
                                        } min
                                    </p>

                                    <button
                                        type="button"
                                        disabled={
                                            disabled ||
                                            route.id === selectedId
                                        }
                                        onClick={() =>
                                            setSelectedId(route.id)
                                        }
                                    >
                                        {route.id === selectedId
                                            ? "Selected"
                                            : "Select Route"}
                                    </button>
                                </article>
                            ))}

                            {selected && (
                                <article>
                                    <h3>Selected Road Route</h3>

                                    <p>
                                        Distance: {
                                            (selected.distanceMeters / 1000)
                                                .toFixed(2)
                                        } km
                                    </p>

                                    <p>
                                        Estimated driving time: {
                                            (selected.durationSeconds / 60)
                                                .toFixed(2)
                                        } min
                                    </p>

                                    <small>
                                        These metrics describe the selected
                                        road alternative. The original
                                        optimization summary remains the
                                        matrix-based result.
                                    </small>
                                </article>
                            )}

                            <button
                                type="button"
                                onClick={() => {
                                    setData(null);
                                    setSelectedId(null);
                                }}
                            >
                                Close Route Comparison
                            </button>

                            <p>
                                Travel times are estimates,
                                without live traffic.
                            </p>
                        </>
                    )}
                </section>
            )}
        </>
    );
}

