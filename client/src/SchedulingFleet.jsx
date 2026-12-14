import { apiFetch } from "./apiFetch.js";
import { setupMap } from "./mapTools";
import { useState, useEffect, useRef } from "react";
import L from "leaflet";
import FleetPanel from "./FleetPanel";

const colors = [
    "#2563eb", "#ea580c", "#16a34a", "#9333ea",
    "#dc2626", "#0891b2", "#ca8a04", "#475569"
];

function seconds(value) {
    const [h,m] = value.split(":").map(Number);
    return h*3600+m*60;
}

function clock(value) {
    const minutes = Math.floor(value/60);

    return [
        Math.floor(minutes/60),
        minutes%60
    ].map(v=>String(v).padStart(2,"0")).join(":");
}

function ScheduleMap({routes}) {
    const ref = useRef(null);

    useEffect(()=>{
        const map = L.map(ref.current);

        setupMap(map);

        const layers = L.featureGroup().addTo(map);

        routes.forEach((v,i)=>{
            if (!v.geometry) return;

            L.geoJSON(v.geometry,{
                style:{
                    color:colors[i%colors.length],
                    weight:5,
                    opacity:0.85
                }
            }).addTo(layers);
        });

        const bounds = layers.getBounds();

        if (bounds.isValid()) {
            map.fitBounds(bounds,{
                padding:[30,30],
                maxZoom:15
            });
        } else {
            map.setView([0,0],2);
        }

        return ()=>map.remove();
    },[routes]);

    return (
        <div
            ref={ref}
            style={{
                height:400,
                borderRadius:12,
                marginTop:16
            }}
        />
    );
}

function SchedulePanel({points}) {
    const [start,setStart] = useState("09:00");
    const [end,setEnd] = useState("18:00");

    const [orders,setOrders] = useState(
        points.slice(1).map(()=>({
            earliest:"09:00",
            latest:"17:00",
            service:10,
            demand:1
        }))
    );

    const [capacities,setCapacities] = useState([
        Math.max(1,Math.ceil((points.length-1)/2)),
        Math.max(1,Math.ceil((points.length-1)/2))
    ]);

    const [result,setResult] = useState(null);
    const [loading,setLoading] = useState(false);
    const [error,setError] = useState("");

    const controller = useRef(null);

    useEffect(()=>{
        return ()=>controller.current?.abort();
    },[]);

    function updateOrder(index,key,value) {
        setOrders(old=>old.map((o,i)=>
            i===index?{...o,[key]:value}:o
        ));

        setResult(null);
    }

    async function optimize(event) {
        event.preventDefault();

        if (loading) return;

        setError("");
        setResult(null);

        const shift = {
            start:seconds(start),
            end:seconds(end)
        };

        const windows = [
            null,
            ...orders.map(o=>({
                earliest:seconds(o.earliest),
                latest:seconds(o.latest),
                serviceSeconds:Number(o.service)*60
            }))
        ];

        if (
            shift.start>=shift.end ||
            windows.slice(1).some(w=>w.earliest>w.latest)
        ) {
            setError("Check shift and delivery time windows.");
            return;
        }

        const request = new AbortController();
        controller.current = request;

        setLoading(true);

        try {
            const response = await apiFetch(
                "/api/fleet/time-windows",
                {
                    method:"POST",
                    headers:{
                        "Content-Type":"application/json"
                    },
                    signal:request.signal,
                    body:JSON.stringify({
                        locations:points,
                        demands:[
                            0,
                            ...orders.map(o=>Number(o.demand))
                        ],
                        vehicles:capacities.map((c,i)=>({
                            id:`V${i+1}`,
                            capacity:Number(c)
                        })),
                        windows,
                        shift,
                        includeGeometry:true
                    })
                }
            );

            const body = await response.json();

            if (!response.ok) {
                throw new Error(body.error || "Scheduling failed");
            }

            setResult(body.data);

        } catch(e) {
            if (!request.signal.aborted) {
                setError(e.message);
            }
        } finally {
            if (!request.signal.aborted) {
                setLoading(false);
            }
        }
    }

    if (points.length<2) return null;

    return (
        <section className="fleet-panel">

            <h2>Delivery Time Windows</h2>

            <p>
                Schedule deliveries using vehicle capacity,
                customer availability and driver shifts.
            </p>

            <form
                onSubmit={optimize}
                onChange={()=>setResult(null)}
            >
                <fieldset disabled={loading}>

                    <h3>Driver Shift</h3>

                    <label>
                        Start
                        <input type="time" required
                            value={start}
                            onChange={e=>setStart(e.target.value)}
                        />
                    </label>

                    <label>
                        End
                        <input type="time" required
                            value={end}
                            onChange={e=>setEnd(e.target.value)}
                        />
                    </label>

                    <h3>Vehicle Capacities</h3>

                    {capacities.map((c,i)=>(
                        <div key={i} className="fleet-input">

                            <label>
                                Vehicle {i+1} capacity
                                <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    required
                                    value={c}
                                    onChange={e=>
                                        setCapacities(old=>
                                            old.map((v,j)=>
                                                j===i?e.target.value:v
                                            )
                                        )
                                    }
                                />
                            </label>

                        </div>
                    ))}

                    <button
                        type="button"
                        disabled={capacities.length>=8}
                        onClick={()=>{
                            setCapacities(old=>[...old,10]);
                            setResult(null);
                        }}
                    >
                        Add Vehicle
                    </button>

                    <button
                        type="button"
                        disabled={capacities.length<=1}
                        onClick={()=>{
                            setCapacities(old=>old.slice(0,-1));
                            setResult(null);
                        }}
                    >
                        Remove Vehicle
                    </button>

                    <h3>Delivery Constraints</h3>

                    {orders.map((o,i)=>(
                        <article
                            key={i}
                            className="vehicle-result"
                        >

                            <h4>{points[i+1].name}</h4>

                            <label>
                                Earliest service start
                                <input type="time" required
                                    value={o.earliest}
                                    onChange={e=>updateOrder(
                                        i,"earliest",e.target.value
                                    )}
                                />
                            </label>

                            <label>
                                Latest service start
                                <input type="time" required
                                    value={o.latest}
                                    onChange={e=>updateOrder(
                                        i,"latest",e.target.value
                                    )}
                                />
                            </label>

                            <label>
                                Service duration (minutes)
                                <input type="number"
                                    min="0" max="1440"
                                    step="1" required
                                    value={o.service}
                                    onChange={e=>updateOrder(
                                        i,"service",e.target.value
                                    )}
                                />
                            </label>

                            <label>
                                Order demand (capacity units)
                                <input type="number"
                                    min="1" step="1" required
                                    value={o.demand}
                                    onChange={e=>updateOrder(
                                        i,"demand",e.target.value
                                    )}
                                />
                            </label>

                        </article>
                    ))}

                    <button type="submit">
                        {loading
                            ?"Generating schedule..."
                            :"Generate Optimized Schedule"}
                    </button>

                </fieldset>
            </form>

            {error && <p className="error">{error}</p>}

            {result && (
                <section>
                    <h2>Schedule Results</h2>

                    <p>
                        Assigned: {result.assignedCount}
                        /{points.length-1}
                    </p>

                    <p>
                        Fleet distance: {
                            (result.totalDistance/1000).toFixed(2)
                        } km
                    </p>

                    <p>
                        Total waiting: {
                            (result.totalWaitingSeconds/60).toFixed(1)
                        } min
                    </p>

                    {result.routes.some(v=>v.geometry) && (
                        <ScheduleMap routes={result.routes}/>
                    )}

                    {result.routes.map((v,i)=>(
                        <article
                            key={v.id}
                            className="vehicle-result"
                            style={{
                                borderLeft:
                                    `5px solid ${colors[i%colors.length]}`
                            }}
                        >
                            <h3>Vehicle {v.id}</h3>

                            <p>Load: {v.load}/{v.capacity}</p>

                            <p>
                                Return to depot: {clock(v.returnTime)}
                            </p>

                            <p>
                                Driving: {
                                    (v.travelTimeSeconds/60).toFixed(1)
                                } min
                            </p>

                            {v.geometryWarning && (
                                <p>{v.geometryWarning}</p>
                            )}

                            <div style={{overflowX:"auto"}}>
                                <table style={{width:"100%"}}>
                                    <thead>
                                        <tr>
                                            <th>Delivery</th>
                                            <th>Arrival</th>
                                            <th>Service</th>
                                            <th>Departure</th>
                                            <th>Wait</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {v.schedule.map(s=>(
                                            <tr key={s.stop}>
                                                <td>{s.name}</td>
                                                <td>{clock(s.arrival)}</td>
                                                <td>{clock(s.serviceStart)}</td>
                                                <td>{clock(s.departure)}</td>
                                                <td>
                                                    {(s.waitingSeconds/60)
                                                        .toFixed(1)} min
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </article>
                    ))}

                    {!result.complete && (
                        <article className="vehicle-result">
                            <h3>Unassigned Deliveries</h3>

                            {result.unassignedStops.map((p,i)=>(
                                <p key={i}>{p.name}</p>
                            ))}

                            <small>
                                No feasible insertion was found
                                by the scheduling heuristic.
                            </small>
                        </article>
                    )}

                    <small>
                        Estimated schedule without live traffic.
                        Distance and timing use the road matrix.
                    </small>
                </section>
            )}
        </section>
    );
}

export default function SchedulingFleet(props) {
    return (
        <>
            <FleetPanel {...props}/>

            <SchedulePanel
                key={JSON.stringify(props.points)}
                points={props.points}
            />
        </>
    );
}


