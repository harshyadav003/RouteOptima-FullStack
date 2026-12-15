import { formatDuration } from "./formatDuration";
import { apiFetch } from "./apiFetch.js";
import { useState } from "react";
import { RefreshCw, Route, Clock } from "lucide-react";
import MapView from "./MapView";

const ignoreClick = () => {};

export default function DynamicReplan({ assignment }) {

    const [result,setResult] = useState(null);
    const [points,setPoints] = useState([]);
    const [busy,setBusy] = useState(false);
    const [error,setError] = useState("");
    const [start,setStart] = useState("depot");

    const remaining = assignment.orders.filter(
        o => ["assigned","in-transit"].includes(o.status)
    );

    const completed = assignment.orders.filter(
        o => o.status === "delivered"
    );

    async function replan() {

        setBusy(true);
        setError("");
        setResult(null);

        try {

            const origin = start === "depot"
                ? assignment.depot
                : completed.find(o => o._id === start);

            const locations = [
                {
                    name:"Starting location",
                    lat:origin?.lat,
                    lng:origin?.lng
                },
                ...remaining.map(o=>({
                    name:o.customerName,
                    lat:o.lat,
                    lng:o.lng
                }))
            ];

            if(locations.some(p =>
                !Number.isFinite(p.lat) ||
                !Number.isFinite(p.lng)
            )){
                throw new Error("Location coordinates unavailable.");
            }

            const response = await apiFetch("/api/routes/replan",{
                method:"POST",
                headers:{
                    "Content-Type":"application/json"
                },
                body:JSON.stringify({
                    locations,
                    current:0,
                    deliveries:remaining.map((_,i)=>i+1),
                    completed:[],
                    depot:0,
                    returnToDepot:false,
                    objective:"duration",
                    includeGeometry:true
                })
            });

            const data = await response.json();

            if(!response.ok){
                throw new Error(data.error || "Replanning failed");
            }

            setPoints(locations);
            setResult(data.data);

        }catch(err){
            setError(err.message);
        }finally{
            setBusy(false);
        }
    }

    if(!remaining.length) return null;

    return (
        <div className="dr-replan">

            <h3>Dynamic route replanning</h3>

            <p>
                {remaining.length} remaining stops.
                Completed deliveries are excluded.
            </p>

            <label>Replan from</label>

            <select
                value={start}
                disabled={busy}
                onChange={e=>{
                    setStart(e.target.value);
                    setResult(null);
                }}
            >
                <option value="depot">Original depot</option>

                {completed.map(o=>(
                    <option key={o._id} value={o._id}>
                        {o.customerName}
                    </option>
                ))}
            </select>

            <button
                type="button"
                disabled={busy}
                onClick={replan}
            >
                <RefreshCw size={16}/>
                {busy?"Recalculating...":"Reoptimize remaining route"}
            </button>

            {error && <p role="alert">{error}</p>}

            {result && (
                <>
                    <div className="dr-stats">

                        <article>
                            <Route size={18}/>
                            <small>Updated distance</small>
                            <h2>
                                {(result.totalDistance/1000).toFixed(2)} km
                            </h2>
                        </article>

                        <article>
                            <Clock size={18}/>
                            <small>Estimated duration</small>
                            <h2>
                                {formatDuration(result.travelTimeSeconds)}
                            </h2>
                        </article>

                    </div>

                    {Array.isArray(result.route) && (
                        <MapView
                            points={points}
                            result={result}
                            onPick={ignoreClick}
                        />
                    )}

                    {Array.isArray(result.stops) && (
                        <ol>
                            {result.stops.map((stop,i)=>(
                                <li key={i}>{stop.name}</li>
                            ))}
                        </ol>
                    )}

                    <small>
                        Advisory route only. Original dispatch
                        assignment remains unchanged.
                        Travel time excludes live traffic.
                    </small>
                </>
            )}

        </div>
    );
}
