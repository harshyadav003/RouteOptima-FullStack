import { formatDuration } from "./formatDuration";
import { apiFetch } from "./apiFetch.js";
import { useState, useEffect } from "react";
import {
    Bookmark, Search, Route, Clock, MapPin,
    RefreshCw, Trash2, Map, X, ArrowRight
} from "lucide-react";

import MapView from "./MapView";
import "./savedRoutes.css";

const ignoreClick = () => {};

export default function SavedPlans({ token, onReuse }) {

    const [plans,setPlans] = useState([]);
    const [selected,setSelected] = useState(null);
    const [search,setSearch] = useState("");
    const [error,setError] = useState("");
    const [loading,setLoading] = useState(false);
    const [opening,setOpening] = useState(false);

    async function request(path="",method="GET") {

        const response = await apiFetch(`/api/plans${path}`,{
            method,
            headers:{
                Authorization:`Bearer ${token}`
            }
        });

        const data = await response.json();

        if(!response.ok){
            throw new Error(data.error || "Request failed");
        }

        return data.data;
    }

    async function loadPlans(){

        setLoading(true);
        setError("");

        try{
            setPlans(await request());
        }catch(err){
            setError(err.message);
        }finally{
            setLoading(false);
        }
    }

    useEffect(()=>{
        loadPlans();
    },[token]);

    async function openPlan(id){

        setOpening(true);
        setError("");

        try{
            setSelected(await request(`/${id}`));
        }catch(err){
            setError(err.message);
        }finally{
            setOpening(false);
        }
    }

    async function deletePlan(id){

        if(!window.confirm("Delete this saved draft route?")) return;

        setOpening(true);

        try{
            await request(`/${id}`,"DELETE");
            setSelected(null);
            await loadPlans();
        }catch(err){
            setError(err.message);
        }finally{
            setOpening(false);
        }
    }

    const filtered = plans.filter(plan=>
        plan.title.toLowerCase().includes(search.toLowerCase())
    );

    const points = selected?.input?.locations || [];
    const result = selected?.result;

    const canReuse =
        selected?.mode === "single" &&
        Array.isArray(points) &&
        points.length >= 2 &&
        points.length <= 25 &&
        points.every(p=>
            Number.isFinite(p.lat) &&
            Number.isFinite(p.lng)
        );

    const canPreview =
        canReuse && Array.isArray(result?.route);

    return (
        <div className="rs-library">

            <div className="rs-heading">
                <div>
                    <small>YOUR ROUTE LIBRARY</small>
                    <h1>Saved routes</h1>
                    <p>Access and reuse your planned journeys.</p>
                </div>

                <button
                    onClick={loadPlans}
                    disabled={loading || opening}
                >
                    <RefreshCw size={16}/>
                    {loading?"Refreshing...":"Refresh"}
                </button>
            </div>

            <div className="rs-search">
                <Search size={19}/>
                <input
                    placeholder="Search saved routes..."
                    value={search}
                    onChange={e=>setSearch(e.target.value)}
                />
            </div>

            {error && <p role="alert">{error}</p>}

            {loading && <p>Loading saved routes...</p>}

            {selected && (
                <article className="rs-preview">

                    <div className="rs-card-top">
                        <div>
                            <small>ROUTE PREVIEW</small>
                            <h2>{selected.title}</h2>
                        </div>

                        <button
                            aria-label="Close preview"
                            onClick={()=>setSelected(null)}
                        >
                            <X size={18}/>
                        </button>
                    </div>

                    <div className="rs-metrics">

                        <div>
                            <Route size={18}/>
                            <small>Distance</small>
                            <strong>
                                {Number.isFinite(result?.totalDistance)
                                    ?`${(result.totalDistance/1000).toFixed(2)} km`
                                    :"Unavailable"}
                            </strong>
                        </div>

                        <div>
                            <Clock size={18}/>
                            <small>Estimated time</small>
                            <strong>
                                {Number.isFinite(result?.travelTimeSeconds)
                                    ?`${formatDuration(result.travelTimeSeconds)}`
                                    :"Unavailable"}
                            </strong>
                        </div>

                        <div>
                            <MapPin size={18}/>
                            <small>Locations</small>
                            <strong>{points.length}</strong>
                        </div>

                    </div>

                    {canPreview ? (
                        <MapView
                            key={selected._id}
                            points={points}
                            result={result}
                            onPick={ignoreClick}
                        />
                    ) : (
                        <p>Map preview unavailable for this plan.</p>
                    )}

                    {Array.isArray(result?.stops) && (
                        <>
                            <h3>Journey sequence</h3>

                            <div className="rs-sequence">
                                {result.stops.map((stop,i)=>(
                                    <span key={i}>
                                        {i+1}. {stop.name}
                                    </span>
                                ))}
                            </div>
                        </>
                    )}

                    <button
                        className="rs-primary"
                        disabled={!canReuse || !onReuse}
                        onClick={()=>onReuse(selected)}
                    >
                        Reuse in Route Planner
                        <ArrowRight size={17}/>
                    </button>

                </article>
            )}

            <div className="rs-count">
                {filtered.length} saved routes
            </div>

            {!loading && filtered.length===0 && (
                <div className="rs-empty">
                    <Bookmark size={38}/>
                    <h2>
                        {search?"No matching routes":"No saved routes yet"}
                    </h2>
                    <p>
                        {search
                            ?"Try another search."
                            :"Optimize a journey and save it to your route library."}
                    </p>
                </div>
            )}

            <div className="rs-grid">

                {filtered.map(plan=>(
                    <article key={plan._id} className="rs-card">

                        <div className="rs-card-top">

                            <div className="rs-route-icon">
                                <Route size={23}/>
                            </div>

                            <div className="rs-card-title">
                                <h3>{plan.title}</h3>
                                <small>
                                    {plan.mode==="single"
                                        ?"Multi-stop journey"
                                        :plan.mode}
                                </small>
                            </div>

                        </div>

                        <div className="rs-card-meta">
                            <span>{plan.status}</span>
                            <small>
                                {plan.createdAt
                                    ?new Date(plan.createdAt).toLocaleDateString()
                                    :""}
                            </small>
                        </div>

                        <div className="rs-actions">

                            <button
                                disabled={opening || loading}
                                onClick={()=>openPlan(plan._id)}
                            >
                                <Map size={16}/>
                                View route
                            </button>

                            {plan.status==="draft" && (
                                <button
                                    className="rs-delete"
                                    title="Delete route"
                                    aria-label={`Delete ${plan.title}`}
                                    disabled={opening || loading}
                                    onClick={()=>deletePlan(plan._id)}
                                >
                                    <Trash2 size={16}/>
                                </button>
                            )}

                        </div>

                    </article>
                ))}

            </div>

        </div>
    );
}
