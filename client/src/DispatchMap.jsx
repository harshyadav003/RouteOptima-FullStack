import MapplsFleetMap from "./MapplsFleetMap";

export default function DispatchMap({routes = []}) {
    return (
        <div className="rd-map-panel">
            <MapplsFleetMap routes={routes}/>

            {routes.some(r => !r.geometry) && (
                <small>
                    Routes without road geometry display stop markers only.
                </small>
            )}
        </div>
    );
}
