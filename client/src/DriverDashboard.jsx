import DynamicReplan from "./DynamicReplan";
import "./driver.css";
import "./DriverWorkspace.css";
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
        <section className="dr-dashboard op-driver">

            <div className="op-dr-heading">
                <div>
                    <small className="dr-eyebrow">DRIVER WORKSPACE</small>
                    <h1>Assigned journeys</h1>
                    <p>Welcome, {auth.user.name}</p>
                </div>

                <button
                    className="op-dr-refresh"
                    disabled={busy}
                    onClick={async()=>{
                        setBusy(true);
                        setError("");

                        try{
                            await load();
                        }catch(err){
                            setError(err.message);
                        }finally{
                            setBusy(false);
                        }
                    }}
                >
                    {busy?"Refreshing...":"Refresh deliveries"}
                </button>
            </div>

            <div className="op-dr-stats">
                {[
                    ["Assigned","assigned"],
                    ["In transit","in-transit"],
                    ["Delivered","delivered"]
                ].map(([label,status])=>(
                    <div className="op-dr-stat" key={status}>
                        <small>{label}</small>
                        <strong>
                            {orders.filter(o=>o.status===status).length}
                        </strong>
                    </div>
                ))}
            </div>

            {error && (
                <p className="op-dr-error" role="alert">{error}</p>
            )}

            {message && (
                <p className="op-dr-success" role="status">{message}</p>
            )}

            {!assignments.length && !error && (
                <div className="op-dr-empty">
                    <h3>No assigned journeys</h3>
                    <p>Your assigned delivery routes will appear here.</p>
                </div>
            )}

            {assignments.map(assignment=>{

                const completed = assignment.orders.filter(
                    o=>o.status==="delivered"
                ).length;

                const total = assignment.orders.length;

                return (
                    <article
                        className="op-dr-dispatch"
                        key={assignment.assignmentId}
                    >

                        <div className="op-dr-row">
                            <h2>
                                Dispatch #{assignment.dispatchId.slice(-6)}
                            </h2>

                            <span className={`dr-status ${assignment.status}`}>
                                {assignment.status}
                            </span>
                        </div>

                        <div className="op-dr-summary">
                            <div>
                                <small>Estimated distance</small>
                                <strong>
                                    {(assignment.distanceMeters/1000).toFixed(2)} km
                                </strong>
                            </div>

                            <div>
                                <small>Completed stops</small>
                                <strong>{completed} / {total}</strong>
                            </div>
                        </div>

                        <progress
                            className="op-dr-progress"
                            value={completed}
                            max={total || 1}
                            aria-label="Delivery progress"
                        />

                        <DynamicReplan
                            key={JSON.stringify(
                                assignment.orders.map(o=>[o._id,o.status])
                            )}
                            assignment={assignment}
                        />

                        <h3 className="op-dr-section-title">
                            Delivery stops
                        </h3>

                        <div className="op-dr-timeline">

                            {assignment.orders.map((order,index)=>(
                                <div className="op-dr-stop" key={order._id}>

                                    <div className={
                                        "op-dr-number " +
                                        (order.status==="delivered"?"done":"")
                                    }>
                                        {order.status==="delivered"?"✓":index+1}
                                    </div>

                                    <div className="op-dr-details">

                                        <div className="op-dr-row">
                                            <h3>{order.customerName}</h3>

                                            <span className={`dr-status ${order.status}`}>
                                                {order.status}
                                            </span>
                                        </div>

                                        <p>{order.address}</p>
                                        <small>Demand: {order.demand}</small>

                                        {order.status==="assigned" && (
                                            <button
                                                className="op-dr-action"
                                                disabled={busy}
                                                onClick={()=>update(
                                                    assignment.dispatchId,
                                                    order._id,
                                                    "start"
                                                )}
                                            >
                                                Start delivery
                                            </button>
                                        )}

                                        {order.status==="in-transit" && (
                                            <button
                                                className="op-dr-action"
                                                disabled={busy}
                                                onClick={()=>update(
                                                    assignment.dispatchId,
                                                    order._id,
                                                    "complete"
                                                )}
                                            >
                                                Mark delivered
                                            </button>
                                        )}

                                        {order.status==="delivered" && (
                                            <small className="op-dr-success">
                                                Delivery completed
                                            </small>
                                        )}

                                    </div>
                                </div>
                            ))}

                        </div>
                    </article>
                );
            })}

            <footer className="op-dr-footer">
                © 2026 OptiPath | Designed by HARSH YADAV
            </footer>

        </section>
    );
}
