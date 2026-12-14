import { useState, useEffect } from "react";
import {
    Package, Truck, Users, Route,
    CheckCircle2, Clock, RefreshCw, ArrowUpRight
} from "lucide-react";

import {
    ResponsiveContainer,
    PieChart, Pie, Cell, Tooltip,
    BarChart, Bar, XAxis, YAxis, CartesianGrid
} from "recharts";

import { api } from "./api";

export default function BusinessOverview({ token }) {

    const [data,setData] = useState(null);
    const [loading,setLoading] = useState(true);
    const [error,setError] = useState("");

    async function load(){

        setLoading(true);
        setError("");

        try {

            const [orders,vehicles,drivers,dispatches] =
                await Promise.all([
                    api(token,"/orders"),
                    api(token,"/vehicles"),
                    api(token,"/drivers"),
                    api(token,"/dispatch/history")
                ]);

            setData({orders,vehicles,drivers,dispatches});

        } catch(err){

            setError(err.message);

        } finally {

            setLoading(false);
        }
    }

    useEffect(()=>{
        load();
    },[token]);

    const orders = data?.orders || [];
    const vehicles = data?.vehicles || [];
    const drivers = data?.drivers || [];
    const dispatches = data?.dispatches || [];

    const delivered = orders.filter(
        o=>o.status==="delivered"
    ).length;

    const pending = orders.filter(
        o=>o.status==="pending"
    ).length;

    const available = vehicles.filter(
        v=>v.status==="available"
    ).length;

    const active = dispatches.filter(
        d=>["confirmed","in-progress"].includes(d.status)
    ).length;

    const metrics = [
        ["Total orders",orders.length,Package],
        ["Delivered orders",delivered,CheckCircle2],
        ["Pending orders",pending,Clock],
        ["Available vehicles",available,Truck],
        ["Registered drivers",drivers.length,Users],
        ["Active dispatches",active,Route]
    ];

    const statuses = [
        ["Pending","pending","#eab308"],
        ["Assigned","assigned","#64748b"],
        ["In transit","in-transit","#3b82f6"],
        ["Delivered","delivered","#10b981"],
        ["Failed","failed","#ef4444"],
        ["Cancelled","cancelled","#a3a3a3"]
    ].map(([name,status,color])=>({
        name,
        color,
        value:orders.filter(o=>o.status===status).length
    }));

    const fleet = [
        "available","assigned","maintenance","inactive"
    ].map(status=>({
        name:status,
        count:vehicles.filter(v=>v.status===status).length
    }));

    return (
        <div className="ro-overview">

            <div className="ro-overview-heading">

                <div>
                    <small className="ro-eyebrow">
                        OPERATIONS WORKSPACE
                    </small>

                    <h1>Operations overview</h1>

                    <p>
                        Monitor your delivery network and fleet activity.
                    </p>
                </div>

                <button
                    className="ro-refresh"
                    disabled={loading}
                    onClick={load}
                >
                    <RefreshCw
                        size={16}
                        className={loading?"ro-spin":""}
                    />
                    {loading?"Refreshing...":"Refresh data"}
                </button>

            </div>

            {error && <p role="alert">{error}</p>}

            <div className="ro-stat-grid">

                {metrics.map(([label,value,Icon])=>(
                    <article className="ro-stat-card" key={label}>

                        <div className="ro-stat-top">
                            <span>{label}</span>
                            <Icon size={18}/>
                        </div>

                        <strong className="ro-stat-value">
                            {data?value:"—"}
                        </strong>

                        <small>Current records</small>

                    </article>
                ))}

            </div>

            <div className="ro-analytics-grid">

                <article className="ro-chart-card">

                    <h2>Delivery breakdown</h2>
                    <p>Distribution by order status</p>

                    {orders.length ? (

                        <ResponsiveContainer width="100%" height={230}>
                            <PieChart>
                                <Pie
                                    data={statuses.filter(s=>s.value)}
                                    dataKey="value"
                                    nameKey="name"
                                    innerRadius={65}
                                    outerRadius={92}
                                    paddingAngle={3}
                                    stroke="none"
                                >
                                    {statuses.filter(s=>s.value).map(s=>(
                                        <Cell key={s.name} fill={s.color}/>
                                    ))}
                                </Pie>
                                <Tooltip contentStyle={{
                                    background:"var(--ro-surface)",
                                    border:"1px solid var(--ro-border)",
                                    color:"var(--ro-text)"
                                }}/>
                            </PieChart>
                        </ResponsiveContainer>

                    ) : (

                        <div className="ro-empty-chart">
                            <Package size={32}/>
                            <p>No delivery data yet</p>
                        </div>

                    )}

                    <div className="ro-chart-legend">

                        {statuses.map(s=>(
                            <div key={s.name}>
                                <span style={{background:s.color}}/>
                                {s.name}
                                <strong>{data?s.value:"—"}</strong>
                            </div>
                        ))}

                    </div>

                </article>

                <article className="ro-chart-card">

                    <h2>Fleet availability</h2>
                    <p>Current vehicle status</p>

                    {vehicles.length ? (

                        <ResponsiveContainer width="100%" height={280}>
                            <BarChart data={fleet}>
                                <CartesianGrid
                                    stroke="var(--ro-border)"
                                    vertical={false}
                                    strokeDasharray="4 4"
                                />
                                <XAxis
                                    dataKey="name"
                                    stroke="var(--ro-muted)"
                                    fontSize={11}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    stroke="var(--ro-muted)"
                                    fontSize={11}
                                />
                                <Tooltip
                                    cursor={{fill:"var(--ro-hover)"}}
                                    contentStyle={{
                                        background:"var(--ro-surface)",
                                        border:"1px solid var(--ro-border)"
                                    }}
                                />
                                <Bar
                                    dataKey="count"
                                    fill="#10b981"
                                    radius={[5,5,0,0]}
                                    maxBarSize={48}
                                />
                            </BarChart>
                        </ResponsiveContainer>

                    ) : (

                        <div className="ro-empty-chart">
                            <Truck size={32}/>
                            <p>No vehicles registered</p>
                        </div>

                    )}

                </article>

            </div>

            <article className="ro-recent">

                <h2>
                    Recent dispatches <ArrowUpRight size={17}/>
                </h2>

                <p>Your latest delivery operations</p>

                <div className="ro-table-wrap">
                    <table className="ro-table">

                        <thead>
                            <tr>
                                <th>Dispatch ID</th>
                                <th>Vehicles</th>
                                <th>Distance</th>
                                <th>Status</th>
                                <th>Created</th>
                            </tr>
                        </thead>

                        <tbody>
                            {dispatches.slice(0,8).map(d=>(
                                <tr key={d._id}>
                                    <td>#{d._id.slice(-6).toUpperCase()}</td>
                                    <td>{d.assignments.length}</td>
                                    <td>
                                        {(d.totalDistanceMeters/1000).toFixed(2)} km
                                    </td>
                                    <td>
                                        <span className={`ro-status ${d.status}`}>
                                            {d.status}
                                        </span>
                                    </td>
                                    <td>
                                        {new Date(d.createdAt).toLocaleDateString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>

                    </table>
                </div>

                {!dispatches.length && (
                    <p className="ro-empty-table">
                        No dispatches available.
                    </p>
                )}

            </article>

            <small>
                Analytics reflect the latest records returned by the API.
            </small>

        </div>
    );
}
