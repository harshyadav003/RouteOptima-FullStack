import DispatchMap from "./DispatchMap";
import "./dispatch.css";
import "./DispatchManager.css";
import { useState, useEffect } from "react";
import { api } from "./api";
import AddressSearch from "./AddressSearch";

export default function DispatchManager({ token }) {

    const [orders,setOrders] = useState([]);
    const [vehicles,setVehicles] = useState([]);
    const [history,setHistory] = useState([]);

    const [orderIds,setOrderIds] = useState([]);
    const [vehicleIds,setVehicleIds] = useState([]);

    const [depot,setDepot] = useState(null);
    const [preview,setPreview] = useState(null);

    const [error,setError] = useState("");
    const [message,setMessage] = useState("");
    const [busy,setBusy] = useState(false);

    async function load(){

        const [o,v,h] = await Promise.all([
            api(token,"/orders"),
            api(token,"/vehicles"),
            api(token,"/dispatch/history")
        ]);

        setOrders(o.filter(x=>x.status==="pending"));

        setVehicles(v.filter(x=>
            x.status==="available" && x.driverId
        ));

        setHistory(h);
    }

    useEffect(()=>{
        load().catch(err=>setError(err.message));
    },[token]);

    function toggle(id,setter,max){

        setter(previous=>{

            if(previous.includes(id)){
                return previous.filter(x=>x!==id);
            }

            if(previous.length>=max){
                return previous;
            }

            return [...previous,id];
        });

        setPreview(null);
    }

    async function optimize(confirm=false){

        if(!depot || !orderIds.length || !vehicleIds.length){
            setError("Select depot, orders and vehicles.");
            return;
        }

        if(confirm && !window.confirm(
            "Confirm dispatch and reserve selected resources?"
        )) return;

        setBusy(true);
        setError("");
        setMessage("");

        try{

            const result = await api(
                token,
                `/dispatch/${confirm?"confirm":"preview"}`,
                "POST",
                {orderIds,vehicleIds,depot}
            );

            if(confirm){

                setPreview(null);
                setOrderIds([]);
                setVehicleIds([]);

                setMessage("Dispatch confirmed successfully");

                await load();

            }else{

                setPreview(result);
            }

        }catch(err){

            setError(err.message);

            if(confirm) setPreview(null);

        }finally{

            setBusy(false);
        }
    }

    return (
        <section className="op-dispatch">

            <div className="op-dp-heading">
                <h1>Dispatch Management</h1>
                <p>Plan, optimize and manage your delivery operations.</p>
            </div>

            <div className="op-dp-stats">
                <div className="op-dp-card">
                    <span>Pending orders</span>
                    <strong>{orders.length}</strong>
                </div>
                <div className="op-dp-card">
                    <span>Available vehicles</span>
                    <strong>{vehicles.length}</strong>
                </div>
                <div className="op-dp-card">
                    <span>Completed dispatches</span>
                    <strong>
                        {history.filter(d=>d.status==="completed").length}
                    </strong>
                </div>
            </div>

            <div className="op-dp-card op-dp-form">

                <h2>Create dispatch</h2>

                <div className="op-dp-step">
                    <h3>01. Starting location</h3>

                    <AddressSearch
                        disabled={busy}
                        onSelect={(lat,lng,name)=>{
                            setDepot({lat,lng,name});
                            setPreview(null);
                        }}
                    />

                    <p className="op-dp-muted">
                        {depot?.name || "Select your depot location."}
                    </p>
                </div>

                <div className="op-dp-grid">

                    <div className="op-dp-step">
                        <div className="op-dp-row">
                            <h3>02. Pending orders</h3>
                            <small>{orderIds.length}/24 selected</small>
                        </div>

                        <div className="op-dp-list">
                            {!orders.length && (
                                <div className="op-dp-empty">
                                    <strong>No pending orders</strong>
                                    <p>Add orders from the Orders section.</p>
                                </div>
                            )}

                            {orders.map(order=>(
                                <label className="op-dp-option" key={order._id}>
                                    <input
                                        type="checkbox"
                                        checked={orderIds.includes(order._id)}
                                        disabled={busy}
                                        onChange={()=>toggle(
                                            order._id,setOrderIds,24
                                        )}
                                    />

                                    <div>
                                        <strong>{order.customerName}</strong>
                                        <small>{order.address}</small>
                                        <small>Demand: {order.demand}</small>
                                    </div>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="op-dp-step">
                        <div className="op-dp-row">
                            <h3>03. Available vehicles</h3>
                            <small>{vehicleIds.length}/8 selected</small>
                        </div>

                        <div className="op-dp-list">
                            {!vehicles.length && (
                                <div className="op-dp-empty">
                                    <strong>No available vehicles</strong>
                                    <p>Assign drivers to available vehicles.</p>
                                </div>
                            )}

                            {vehicles.map(vehicle=>(
                                <label className="op-dp-option" key={vehicle._id}>
                                    <input
                                        type="checkbox"
                                        checked={vehicleIds.includes(vehicle._id)}
                                        disabled={busy}
                                        onChange={()=>toggle(
                                            vehicle._id,setVehicleIds,8
                                        )}
                                    />

                                    <div>
                                        <strong>{vehicle.name}</strong>
                                        <small>Capacity: {vehicle.capacity}</small>
                                    </div>
                                </label>
                            ))}
                        </div>
                    </div>

                </div>

                <button
                    className="op-dp-primary"
                    disabled={busy || !depot ||
                        !orderIds.length || !vehicleIds.length}
                    onClick={()=>optimize()}
                >
                    {busy?"Processing...":"Generate dispatch preview"}
                </button>

                {error && (
                    <p className="op-dp-error" role="alert">{error}</p>
                )}

                {message && (
                    <p className="op-dp-success" role="status">{message}</p>
                )}

            </div>

            {preview && (
                <section className="op-dp-card">
                    <h2>Optimized dispatch preview</h2>

                    <div className="op-dp-stats">
                        <div className="op-dp-card">
                            <span>Total distance</span>
                            <strong>
                                {(preview.totalDistanceMeters/1000).toFixed(2)} km
                            </strong>
                        </div>

                        <div className="op-dp-card">
                            <span>Vehicles used</span>
                            <strong>{preview.vehiclesUsed}</strong>
                        </div>

                        <div className="op-dp-card">
                            <span>Unassigned orders</span>
                            <strong>{preview.unassigned.length}</strong>
                        </div>
                    </div>

                    <div className="op-dp-map">
                        <DispatchMap routes={preview.routes}/>
                    </div>

                    <div className="op-dp-grid">
                        {preview.routes.filter(
                            route=>route.deliveries.length
                        ).map(route=>(
                            <article className="op-dp-step" key={route.vehicleId}>

                                <h3>{route.vehicleName}</h3>

                                <div className="rd-capacity">
                                    <div className="rd-capacity-heading">
                                        <span>Capacity utilization</span>
                                        <strong>
                                            {route.capacity > 0
                                                ? Math.round(route.load/route.capacity*100)
                                                : 0}%
                                        </strong>
                                    </div>

                                    <progress
                                        value={route.load}
                                        max={route.capacity || 1}
                                    />

                                    <small>
                                        Load: {route.load} / {route.capacity}
                                    </small>
                                </div>

                                <p>
                                    Distance: {(route.distanceMeters/1000).toFixed(2)} km
                                </p>

                                <ol className="op-dp-deliveries">
                                    {route.deliveries.map(order=>(
                                        <li key={order.orderId}>
                                            <strong>{order.customerName}</strong>
                                            <small>{order.address}</small>
                                        </li>
                                    ))}
                                </ol>
                            </article>
                        ))}
                    </div>

                    <button
                        className="op-dp-primary"
                        disabled={busy || !preview.complete}
                        onClick={()=>optimize(true)}
                    >
                        Confirm dispatch
                    </button>

                    {!preview.complete && (
                        <p className="op-dp-error">
                            Add sufficient vehicle capacity before confirming.
                        </p>
                    )}
                </section>
            )}

            <section className="op-dp-card">

                <div className="op-dp-row">
                    <h2>Dispatch history</h2>
                    <small>{history.length} records</small>
                </div>

                {!history.length ? (
                    <div className="op-dp-empty">
                        <strong>No dispatches yet</strong>
                        <p>Your dispatch records will appear here.</p>
                    </div>
                ) : (
                    <div className="op-dp-table-wrap">
                        <table className="op-dp-table">
                            <thead>
                                <tr>
                                    <th>Dispatch ID</th>
                                    <th>Assignments</th>
                                    <th>Distance</th>
                                    <th>Status</th>
                                    <th>Created</th>
                                </tr>
                            </thead>

                            <tbody>
                                {history.map(dispatch=>(
                                    <tr key={dispatch._id}>
                                        <td>#{dispatch._id.slice(-6)}</td>
                                        <td>{dispatch.assignments.length}</td>
                                        <td>
                                            {(dispatch.totalDistanceMeters/1000).toFixed(2)} km
                                        </td>
                                        <td>
                                            <span className={`rd-status ${dispatch.status}`}>
                                                {dispatch.status}
                                            </span>
                                        </td>
                                        <td>
                                            {new Date(dispatch.createdAt).toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </section>
    );
}
