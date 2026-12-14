import { setupMap } from "./mapTools";
import { useEffect, useRef } from "react";
import L from "leaflet";

export default function MapView({ points, result, onPick, alternativeGeometries = [], comparisonActive = false }) {
    const container = useRef(null);
    const mapRef = useRef(null);
    const layerRef = useRef(null);

    useEffect(() => {
        const map = L.map(container.current)
            .setView([52.52, 13.40], 12);

        setupMap(map);

        mapRef.current = map;
        layerRef.current = L.layerGroup().addTo(map);

        return () => {
            map.remove();
            mapRef.current = null;
            layerRef.current = null;
        };
    }, []);

    useEffect(() => {
        const map = mapRef.current;

        function handleClick(event) {
            onPick(event.latlng.lat, event.latlng.lng);
        }

        map.on("click", handleClick);

        return () => map.off("click", handleClick);
    }, [onPick]);

    useEffect(() => {
        const layer = layerRef.current;
        layer.clearLayers();

        alternativeGeometries.forEach(geometry => {
            L.geoJSON(geometry, {
                interactive: false,
                style: {
                    color: "#94a3b8",
                    weight: 6,
                    opacity: 0.85
                }
            }).addTo(layer);
        });

        if (result?.geometry) {
            L.geoJSON(result.geometry, {
                style: {
                    color: "#10b981",
                    weight: 5,
                    opacity: 0.85
                }
            }).addTo(layer);
        }

        points.forEach((point, index) => {
            const order = result
                ? result.route.indexOf(index)
                : index;

            const marker = L.circleMarker(
                [point.lat, point.lng],
                {
                    radius: 10,
                    color: "#ffffff",
                    weight: 3,
                    fillColor: index === 0
                        ? "#16a34a"
                        : "#10b981",
                    fillOpacity: 1,
                    bubblingMouseEvents: false
                }
            );

            marker.bindTooltip(
                index === 0 ? "Start" : String(order),
                {
                    permanent: true,
                    direction: "top"
                }
            );

            marker.addTo(layer);
        });
        if (comparisonActive && layer.getLayers().length) {
        const bounds = L.featureGroup(
            layer.getLayers()
        ).getBounds();

        if (bounds.isValid()) {
            mapRef.current.fitBounds(bounds, {
                padding: [40, 40],
                maxZoom: 15
            });
        }
    }

    }, [points, result, alternativeGeometries, comparisonActive]);

    useEffect(() => {
        if (points.length === 1) {
            mapRef.current.setView(
                [points[0].lat, points[0].lng], 13
            );
        } else if (points.length > 1) {
            mapRef.current.fitBounds(
                points.map(p => [p.lat, p.lng]),
                { padding: [40, 40], maxZoom: 15 }
            );
        }
    }, [points]);

    return <div ref={container} className="map" />;
}




