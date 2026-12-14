import DispatchMap from "./DispatchMap";
import "./dispatch.css";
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
        <section style={{padding:24}}>

            <h1>Dispatch Management</h1>

            <h2>1. Select Depot</h2>

            <AddressSearch
                disabled={busy}
                onSelect={(lat,lng,name)=>{
                    setDepot({lat,lng,name});
                    setPreview(null);
                }}
            />

            <p>{depot?.name || "No depot selected"}</p>

            <h2>2. Select Pending Orders</h2>

            <p>{orderIds.length}/24 selected</p>

            {!orders.length && <p>No pending orders.</p>}

            {orders.map(order=>(
                <label key={order._id}
                    style={{display:"block",padding:8}}>

                    <input
                        type="checkbox"
                        checked={orderIds.includes(order._id)}
                        disabled={busy}
                        onChange={()=>toggle(
                            order._id,setOrderIds,24
                        )}
                    />

                    {" "}{order.customerName}
                    {" - "}{order.address}
                    {" | Demand: "}{order.demand}

                </label>
            ))}

            <h2>3. Select Available Vehicles</h2>

            <p>{vehicleIds.length}/8 selected</p>

            {!vehicles.length && (
                <p>No available vehicles with assigned drivers.</p>
            )}

            {vehicles.map(vehicle=>(
                <label key={vehicle._id}
                    style={{display:"block",padding:8}}>

                    <input
                        type="checkbox"
                        checked={vehicleIds.includes(vehicle._id)}
                        disabled={busy}
                        onChange={()=>toggle(
                            vehicle._id,setVehicleIds,8
                        )}
                    />

                    {" "}{vehicle.name}
                    {" | Capacity: "}{vehicle.capacity}

                </label>
            ))}

            <button
                disabled={busy || !depot ||
                    !orderIds.length || !vehicleIds.length}
                onClick={()=>optimize()}
            >
                {busy?"Processing...":"Generate Dispatch Preview"}
            </button>

            {error && <p role="alert" style={{color:"crimson"}}>
                {error}
            </p>}

            {message && <p role="status">{message}</p>}

            {preview && (
                <section>

                    <h2>Optimized Dispatch Preview</h2>

<DispatchMap routes={preview.routes}/>

                    <p>
                        Total distance: {
                            (preview.totalDistanceMeters/1000).toFixed(2)
                        } km
                    </p>

                    <p>Vehicles used: {preview.vehiclesUsed}</p>

                    <p>Unassigned orders: {preview.unassigned.length}</p>

                    {preview.routes.filter(
                        route=>route.deliveries.length
                    ).map(route=>(
                        <article key={route.vehicleId}
                            style={{
                                border:"1px solid #aaa",
                                padding:16,
                                margin:12,
                                borderRadius:8
                            }}>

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
                                Distance: {
                                    (route.distanceMeters/1000).toFixed(2)
                                } km
                            </p>

                            <ol>
                                {route.deliveries.map(order=>(
                                    <li key={order.orderId}>
                                        {order.customerName}
                                        {" - "}{order.address}
                                    </li>
                                ))}
                            </ol>

                        </article>
                    ))}

                    <button
                        disabled={busy || !preview.complete}
                        onClick={()=>optimize(true)}
                    >
                        Confirm Dispatch
                    </button>

                    {!preview.complete && (
                        <p>Add sufficient vehicle capacity before confirming.</p>
                    )}

                </section>
            )}

            <h2>Dispatch History</h2>

            {!history.length && <p>No dispatches yet.</p>}

            {history.map(dispatch=>(
                <article key={dispatch._id}
                    style={{
                        padding:16,
                        border:"1px solid #aaa",
                        marginBottom:12,
                        borderRadius:8
                    }}>

                    <h3>Dispatch #{dispatch._id.slice(-6)}</h3>

                    <span className={`rd-status ${dispatch.status}`}>
    {dispatch.status}
</span>

                    <p>Assignments: {dispatch.assignments.length}</p>

                    <p>
                        Distance: {
                            (dispatch.totalDistanceMeters/1000).toFixed(2)
                        } km
                    </p>

                    <small>
                        {new Date(dispatch.createdAt).toLocaleString()}
                    </small>

                </article>
            ))}

        </section>
    );
}

