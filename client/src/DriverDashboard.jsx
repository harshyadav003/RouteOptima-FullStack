import DynamicReplan from "./DynamicReplan";
import "./driver.css";
import { useState, useEffect } from "react";
import { api } from "./api";

export default function DriverDashboard({ auth }) {

    const [assignments,setAssignments] = useState([]);
    const [busy,setBusy] = useState(false);
    const [error,setError] = useState("");
    const [message,setMessage] = useState("");

    async function load(){

        const data = await api(auth.token,"/deliveries");

        setAssignments(data);
    }

    useEffect(()=>{
        load().catch(err=>setError(err.message));
    },[auth.token]);

    async function update(dispatchId,orderId,action){

        setBusy(true);
        setError("");
        setMessage("");

        try{

            await api(
                auth.token,
                `/deliveries/${dispatchId}/orders/${orderId}`,
                "PATCH",
                {action}
            );

            setMessage(
                action==="start"
                    ?"Delivery started"
                    :"Delivery completed"
            );

            await load();

        }catch(err){

            setError(err.message);

        }finally{

            setBusy(false);
        }
    }

    const orders = assignments.flatMap(a=>a.orders);

    return (
        <section className="dr-dashboard">

            <small className="dr-eyebrow">DRIVER WORKSPACE</small><h1>Assigned journeys</h1>

            <p>Welcome, {auth.user.name}</p>

            <div style={{
                display:"flex",
                flexWrap:"wrap",
                gap:24
            }}>
                <article>
                    <small>Assigned Deliveries</small>
                    <h2>{orders.filter(o=>o.status==="assigned").length}</h2>
                </article>

                <article>
                    <small>In Transit</small>
                    <h2>{orders.filter(o=>o.status==="in-transit").length}</h2>
                </article>

                <article>
                    <small>Delivered</small>
                    <h2>{orders.filter(o=>o.status==="delivered").length}</h2>
                </article>
            </div>

            <button disabled={busy} onClick={async()=>{

                setBusy(true);
                setError("");

                try{
                    await load();
                }catch(err){
                    setError(err.message);
                }finally{
                    setBusy(false);
                }

            }}>
                Refresh Deliveries
            </button>

            {error && <p role="alert" style={{color:"crimson"}}>
                {error}
            </p>}

            {message && <p role="status">{message}</p>}

            {!assignments.length && (
                <p>No deliveries assigned yet.</p>
            )}

            {assignments.map(assignment=>(
                <article key={assignment.assignmentId}
                    style={{
                        border:"1px solid #aaa",
                        padding:20,
                        marginTop:20,
                        borderRadius:10
                    }}>

                    <h2>
                        Dispatch #{assignment.dispatchId.slice(-6)}
                    </h2>

                    <p>Status: {assignment.status}</p>

                    <p>
                        Estimated route distance: {
                            (assignment.distanceMeters/1000).toFixed(2)
                        } km
                    </p>

                    <DynamicReplan
    key={JSON.stringify(assignment.orders.map(o=>[o._id,o.status]))}
    assignment={assignment}
/>

{assignment.orders.map((order,index)=>(
                        <div key={order._id} style={{
                            padding:16,
                            borderBottom:"1px solid #ccc"
                        }}>

                            <h3>
                                Stop {index+1}: {order.customerName}
                            </h3>

                            <p>{order.address}</p>

                            <p>Demand: {order.demand}</p>

                            <span className={`dr-status ${order.status}`}>{order.status}</span>

                            {order.status==="assigned" && (
                                <button
                                    disabled={busy}
                                    onClick={()=>update(
                                        assignment.dispatchId,
                                        order._id,
                                        "start"
                                    )}
                                >
                                    Start Delivery
                                </button>
                            )}

                            {order.status==="in-transit" && (
                                <button
                                    disabled={busy}
                                    onClick={()=>update(
                                        assignment.dispatchId,
                                        order._id,
                                        "complete"
                                    )}
                                >
                                    Mark Delivered
                                </button>
                            )}

                            {order.status==="delivered" && (
                                <strong style={{color:"green"}}>
                                    Delivery Completed
                                </strong>
                            )}

                        </div>
                    ))}

                </article>
            ))}

        </section>
    );
}

