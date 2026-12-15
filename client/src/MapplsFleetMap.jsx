import { useEffect, useRef, useState, useId } from "react";
import { loadMappls } from "./mappls";
import "./mappls-pro.css";

export const MAP_COLORS = [
    "#2563eb", "#16a34a", "#dc2626", "#9333ea",
    "#d97706", "#0891b2", "#db2777", "#64748b"
];

export default function MapplsFleetMap({
    routes = [],
    markers = [],
    height = 450
}) {
    const id = "fleet-map-" + useId().replace(/[^a-zA-Z0-9]/g, "");
    const container = useRef(null);
    const mapRef = useRef(null);
    const sdkRef = useRef(null);

    const [ready, setReady] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        let map;
        let timer;

        async function initialize() {
            try {
                const sdk = await loadMappls();

                if (!active || !container.current) return;

                sdkRef.current = sdk;

                map = new sdk.Map(id, {
                    center: {lat: 22.5937, lng: 78.9629},
                    zoom: 5
                });

                mapRef.current = map;

                map.addListener("load", () => {
                    if (active) setReady(true);
                });

                timer = setTimeout(() => {
                    if (active) setReady(true);
                }, 2500);

            } catch (e) {
                if (active) setError(e.message);
            }
        }

        initialize();

        return () => {
            active = false;
            clearTimeout(timer);
            try { map?.remove?.(); } catch {}
            mapRef.current = null;
        };
    }, [id]);

    useEffect(() => {
        if (!ready || !container.current || !window.ResizeObserver) return;
        let frame;
        const observer = new ResizeObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                try { mapRef.current?.resize?.(); } catch { /* SDK handles its own resize if unsupported. */ }
            });
        });
        observer.observe(container.current);
        return () => { observer.disconnect(); cancelAnimationFrame(frame); };
    }, [ready]);

    useEffect(() => {
        if (!ready || !mapRef.current) return;

        const sdk = sdkRef.current;
        const map = mapRef.current;
        const layers = [];
        const bounds = [];

        function draw(geometry, color) {
            if (!geometry) return;

            if (geometry.type === "Feature") {
                draw(geometry.geometry, color);
                return;
            }

            if (geometry.type === "FeatureCollection") {
                geometry.features.forEach(f => draw(f, color));
                return;
            }

            const lines = geometry.type === "LineString"
                ? [geometry.coordinates]
                : geometry.type === "MultiLineString"
                    ? geometry.coordinates : [];

            lines.forEach(line => {
                const path = line.map(([lng, lat]) => {
                    bounds.push([lng, lat]);
                    return {lat, lng};
                });

                if (path.length < 2) return;

                layers.push(new sdk.Polyline({
                    map,
                    path,
                    strokeColor: color,
                    strokeOpacity: 1,
                    strokeWeight: 6
                }));
            });
        }

        function marker(point, label, color) {
            const lat = Number(point?.lat);
            const lng = Number(point?.lng);

            if (!Number.isFinite(lat) ||
                !Number.isFinite(lng)) return;

            const pin = document.createElement("div");

            pin.textContent = label;

            Object.assign(pin.style, {
                background: color,
                color: "#ffffff",
                border: "2px solid white",
                borderRadius: "50%",
                minWidth: "32px",
                height: "32px",
                display: "grid",
                placeItems: "center",
                fontWeight: "bold",
                boxShadow: "0 3px 9px #0005"
            });

            layers.push(new sdk.Marker({
                map,
                position: {lat, lng},
                html: pin.outerHTML
            }));

            bounds.push([lng, lat]);
        }

        try {
            setError("");

            routes.forEach((route, index) => {
                const color = MAP_COLORS[index % MAP_COLORS.length];

                if (route.geometry) {
                    draw(route.geometry, color);
                }

                (route.stops || []).forEach((stop, i) => {
                    marker(stop, i === 0 ? "S" : `${i}`, color);
                });
            });

            markers.forEach(p => {
                marker(p, p.label || "S", p.color || "#047857");
            });

            if (bounds.length === 1) {
                map.setCenter({
                    lat: bounds[0][1],
                    lng: bounds[0][0]
                });
                map.setZoom(15);
            } else if (bounds.length > 1) {
                try {
                    new sdk.fitBounds({
                        map,
                        cType: 0,
                        bounds,
                        options: {
                            padding: 65,
                            duration: 500
                        }
                    });
                } catch (e) {
                    console.warn("Map bounds:", e.message);
                }
            }

        } catch (e) {
            setError(e.message);
        }

        return () => {
            layers.forEach(layer => {
                try { sdk.remove({map, layer}); } catch {}
            });
        };
    }, [ready, routes, markers]);

    return (
        <div className="ro-mappls-shell">
            {error && <p role="alert">{error}</p>}
            {!ready && !error && <p>Loading fleet map...</p>}

            <div
                id={id}
                ref={container}
                className="op-map-canvas"
                style={{
                    width: "100%",
                    height,
                    borderRadius: 12,
                    overflow: "hidden"
                }}
            />

            <div style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 14,
                paddingTop: 12
            }}>
                {routes.map((route, i) => (
                    <span key={i} style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6
                    }}>
                        <span style={{
                            width: 12,
                            height: 12,
                            borderRadius: 4,
                            background: MAP_COLORS[i % MAP_COLORS.length]
                        }}/>
                        {route.vehicleName || route.id || `Vehicle ${i+1}`}
                    </span>
                ))}
            </div>
        </div>
    );
}
