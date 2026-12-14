import { useEffect, useRef } from "react";
import L from "leaflet";
import { setupMap } from "./mapTools";

const colors = [
    "#10b981", "#3b82f6", "#f59e0b", "#a855f7",
    "#ef4444", "#06b6d4", "#ec4899", "#64748b"
];

export default function DispatchMap({ routes }) {

    const container = useRef(null);

    useEffect(() => {

        const map = L.map(container.current)
            .setView([28.6139,77.2090],11);

        setupMap(map);

        const layers = L.featureGroup().addTo(map);

        routes.forEach((route,index) => {

            const color = colors[index % colors.length];

            const stops = (route.stops || []).filter(stop =>
                Number.isFinite(stop.lat) &&
                Number.isFinite(stop.lng)
            );

            const coordinates = stops.map(stop =>
                [stop.lat,stop.lng]
            );

            if(coordinates.length > 1){

                L.polyline(coordinates,{
                    color,
                    weight:4,
                    opacity:.85,
                    dashArray:"8 6"
                }).addTo(layers);
            }

            stops.forEach((stop,i)=>{

                L.circleMarker([stop.lat,stop.lng],{
                    radius:i===0?9:7,
                    color:"#ffffff",
                    weight:2,
                    fillColor:color,
                    fillOpacity:1
                })
                .bindTooltip(
                    i===0?"Start":`V${index+1} - Stop ${i}`,
                    {direction:"top"}
                )
                .addTo(layers);

            });

        });

        const bounds = layers.getBounds();

        if(bounds.isValid()){
            map.fitBounds(bounds,{
                padding:[35,35],
                maxZoom:15
            });
        }

        return ()=>map.remove();

    },[routes]);

    return (
        <div className="rd-map-panel">

            <div ref={container} className="rd-map"/>

            <div className="rd-legend">
                {routes.map((route,index)=>(
                    <span key={route.vehicleId}>
                        <i style={{
                            background:colors[index%colors.length]
                        }}/>
                        {route.vehicleName}
                    </span>
                ))}
            </div>

            <small>
                Dashed lines represent optimized stop order,
                not actual road geometry.
            </small>

        </div>
    );
}
