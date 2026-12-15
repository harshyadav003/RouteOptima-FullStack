import "./mappls-pro.css";
import { useEffect, useRef, useState } from "react";
import { loadMappls } from "./mappls";

const EMPTY = [];

export default function MapView({
    points = EMPTY,
    result,
    onPick,
    alternativeGeometries = EMPTY,
    comparisonActive = false
}) {
    const container = useRef(null);
    const mapRef = useRef(null);
    const sdkRef = useRef(null);
    const pickRef = useRef(onPick);

    const [ready, setReady] = useState(false);
    const [error, setError] = useState("");

    pickRef.current = onPick;

    useEffect(() => {
        let active = true;
        let map;

        async function initialize() {
            try {
                const sdk = await loadMappls();

                if (!active || !container.current) return;

                sdkRef.current = sdk;
    container.current.id = "mappls-" + crypto.randomUUID();

                map = new sdk.Map(container.current.id, {
                    center: {lat: 22.5937, lng: 78.9629},
                    zoom: 5,


                });

                mapRef.current = map;

    setTimeout(() => {
        if (active) setReady(true);
    }, 2500);

                map.addListener("load", () => {
                    if (active) setReady(true);
                });

                map.addListener("click", event => {
                    const p = event.lngLat || event.latLng;

                    if (p &&
                        Number.isFinite(p.lat) &&
                        Number.isFinite(p.lng)) {
                        pickRef.current?.(p.lat, p.lng);
                    }
                });

            } catch (e) {
                console.error("Mappls initialization failed:", e);
    if (active) setError(e.message);
            }
        }

        initialize();

        return () => {
            active = false;
            try {
                map?.remove?.();
            } catch (e) {
                console.warn("Map cleanup:", e.message);
            }
            mapRef.current = null;
        };
    }, []);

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

        const map = mapRef.current;
        const sdk = sdkRef.current;
        const overlays = [];
        const bounds = [];

        function drawGeometry(geometry, color) {
            if (!geometry) return;

            if (geometry.type === "Feature") {
                drawGeometry(geometry.geometry, color);
                return;
            }

            const lines = geometry.type === "LineString"
                ? [geometry.coordinates]
                : geometry.type === "MultiLineString"
                    ? geometry.coordinates
                    : [];

            lines.forEach(line => {
                const path = line.map(([lng, lat]) => {
                    bounds.push([lng, lat]);
                    return {lat, lng};
                });

                const polyline = new sdk.Polyline({
                    map,
                    path,
                    strokeColor: color,
                    strokeOpacity: 1,
                    strokeWeight: 6,
    fitbounds: true,
    fitboundOptions: {
        padding: 60,
        duration: 500
    }
                });

                overlays.push(polyline);
            });
        }

        try {
            alternativeGeometries.forEach(g =>
                drawGeometry(g, "#94a3b8")
            );

            console.log("Optimization result:", result);
    console.log("Route geometry:", result?.geometry);
    drawGeometry(result?.geometry, "#10b981");

            points.forEach((point, index) => {
                const lat = Number(point.lat);
                const lng = Number(point.lng);

                if (!Number.isFinite(lat) ||
                    !Number.isFinite(lng)) return;

                const order = result?.route
                    ? result.route.indexOf(index)
                    : index;

                const pin = document.createElement("div");

                pin.textContent =
                    index === 0 ? "S" : String(order);

                Object.assign(pin.style, {
                    background: index === 0
                        ? "#047857" : "#2563eb",
                    color: "#ffffff",
                    width: "34px",
                    height: "34px",
                    border: "2px solid white",
                    borderRadius: "50%",
                    display: "grid",
                    placeItems: "center",
                    fontWeight: "bold",
                    boxShadow: "0 2px 8px #0005"
                });

                const marker = new sdk.Marker({
                    map,
                    position: {lat, lng},
                    html: pin.outerHTML
                });

                overlays.push(marker);
                bounds.push([lng, lat]);
            });

            if (bounds.length === 1) {
                map.setCenter({
                    lat: bounds[0][1],
                    lng: bounds[0][0]
                });
                map.setZoom(16);
            } else if (bounds.length > 1) {
                console.log("Route bounds:", bounds.length);
            }

        } catch (e) {
            setError(e.message);
        }

        return () => {
            overlays.forEach(layer => {
                try {
                    sdk.remove({map, layer});
                } catch {}
            });
        };

    }, [ready, points, result,
        alternativeGeometries, comparisonActive]);

    return (
        <div className="ro-mappls-shell">
            {error && <p role="alert">{error}</p>}

            {!ready && !error && (
                <p>Loading Mappls Maps...</p>
            )}

            <div
                id="routeoptima-mappls-main"
                ref={container}
                className="map op-map-canvas"
                style={{
                    width: "100%",
                    height: "450px",
                    borderRadius: "12px",
                    overflow: "hidden"
                }}
            />
        </div>
    );
}
