import { Search, Plus, RefreshCw, X } from "lucide-react";
import "./management.css";
import { useState, useEffect } from "react";
import { api } from "./api";
import AddressSearch from "./AddressSearch";

const fields = {
    orders: [
        ["customerName", "Customer name", "text"],
        ["demand", "Package demand", "number"]
    ],
    vehicles: [
        ["name", "Vehicle name", "text"],
        ["registrationNumber", "Registration number", "text"],
        ["capacity", "Vehicle capacity", "number"]
    ],
    drivers: [
        ["name", "Driver name", "text"],
        ["email", "Email address", "email"],
        ["password", "Password (minimum 12 characters)", "password"]
    ]
};

const defaults = {
    orders: {
        customerName: "",
        address: "",
        lat: "",
        lng: "",
        demand: 1,
        priority: "normal"
    },
    vehicles: {
        name: "",
        registrationNumber: "",
        capacity: 100,
        type: "van"
    },
    drivers: {
        name: "",
        email: "",
        password: ""
    }
};

export default function BusinessManager({ token, type }) {

    const [form, setForm] = useState({...defaults[type]});
    const [records, setRecords] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [selected, setSelected] = useState({});
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const [search,setSearch] = useState("");
    const [filter,setFilter] = useState("all");
    const [showForm,setShowForm] = useState(false);

    const getStatus = record => type === "drivers"
        ? (record.active ? "active" : "inactive")
        : record.status;

    const statuses = [...new Set(records.map(getStatus))];

    const filtered = records.filter(record => {
        const text = [
            record.name,
            record.customerName,
            record.email,
            record.address,
            record.registrationNumber
        ].filter(Boolean).join(" ").toLowerCase();

        return text.includes(search.toLowerCase()) &&
            (filter === "all" || getStatus(record) === filter);
    });

    const summaries = type === "orders"
        ? [["Pending","pending"],["Delivered","delivered"]]
        : type === "vehicles"
        ? [["Available","available"],["Assigned","assigned"]]
        : [["Active","active"],["Inactive","inactive"]];

    const title = type[0].toUpperCase() + type.slice(1);

    function update(key, value) {
        setForm(previous => ({
            ...previous,
            [key]: value
        }));
    }

    async function load() {

        const data = await api(token, `/${type}`);

        setRecords(data);

        if (type === "drivers") {
            setVehicles(await api(token, "/vehicles"));
        }
    }

    useEffect(() => {
        load().catch(err => setError(err.message));
    }, [token, type]);

    async function execute(action, success) {

        setBusy(true);
        setError("");
        setMessage("");

        try {
            await action();
            setMessage(success);
            await load();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function create(e) {

        e.preventDefault();

        const body = {...form};

        if (type === "orders") {

            if (body.lat === "" || body.lng === "") {
                setError("Select a delivery location first.");
                return;
            }

            body.lat = Number(body.lat);
            body.lng = Number(body.lng);
            body.demand = Number(body.demand);
        }

        if (type === "vehicles") {
            body.capacity = Number(body.capacity);
        }

        await execute(async () => {
            await api(token, `/${type}`, "POST", body);
            setForm({...defaults[type]}); setShowForm(false);
        }, "Record created successfully");
    }

    return (
        <section className="ro-manager">

            <div className="ro-manager-heading">
    <div>
        <small>BUSINESS WORKSPACE</small>
        <h1>{title}</h1>
        <p>Manage your {type} from one workspace.</p>
    </div>

    <button type="button"
        onClick={()=>setShowForm(v=>!v)}>
        {showForm ? <X size={16}/> : <Plus size={16}/>}
        {showForm ? "Close form" : `New ${title.slice(0,-1)}`}
    </button>
</div>

<div className="ro-manager-stats">
    <article className="ro-manager-stat">
        <small>Total {type}</small>
        <strong>{records.length}</strong>
    </article>

    {summaries.map(([label,status])=>(
        <article className="ro-manager-stat" key={status}>
            <small>{label}</small>
            <strong>
                {records.filter(r=>getStatus(r)===status).length}
            </strong>
        </article>
    ))}
</div>

            {showForm && <form className="ro-manager-form" onSubmit={create} style={{
                display:"grid",
                gap:12,
                maxWidth:500
            }}>

                <h2>Create {title.slice(0,-1)}</h2>

                {fields[type].map(([key,label,inputType]) => (

                    <label key={key} style={{display:"grid",gap:5}}>

                        {label}

                        <input
                            type={inputType}
                            value={form[key]}
                            min={inputType === "number" ? 1 : undefined}
                            step={inputType === "number" ? 1 : undefined}
                            minLength={key === "password" ? 12 : undefined}
                            maxLength={key === "password" ? 128 : undefined}
                            autoComplete={key === "password" ? "new-password" : undefined}
                            disabled={busy}
                            onChange={e => update(key,e.target.value)}
                            required
                        />

                    </label>
                ))}

                {type === "orders" && (
                    <>
                        <AddressSearch
                            disabled={busy}
                            onSelect={(lat,lng,name) => {
                                setForm(previous => ({
                                    ...previous,
                                    lat,lng,address:name
                                }));
                            }}
                        />

                        <p>
                            Address: {form.address || "Not selected"}
                        </p>

                        <label>Priority</label>

                        <select
                            value={form.priority}
                            disabled={busy}
                            onChange={e => update("priority",e.target.value)}
                        >
                            <option value="normal">Normal</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                        </select>
                    </>
                )}

                {type === "vehicles" && (
                    <>
                        <label>Vehicle type</label>

                        <select
                            value={form.type}
                            disabled={busy}
                            onChange={e => update("type",e.target.value)}
                        >
                            <option value="bike">Bike</option>
                            <option value="van">Van</option>
                            <option value="truck">Truck</option>
                        </select>
                    </>
                )}

                <button disabled={busy}>
                    {busy ? "Please wait..." : `Create ${title.slice(0,-1)}`}
                </button>

            </form>}

            {error && (
                <p role="alert" style={{color:"crimson"}}>
                    {error}
                </p>
            )}

            {message && <p role="status">{message}</p>}

            <div className="ro-manager-toolbar">

    <div className="ro-manager-search">
        <Search size={18}/>
        <input
            placeholder={`Search ${type}...`}
            aria-label={`Search ${type}`}
            value={search}
            onChange={e=>setSearch(e.target.value)}
        />
    </div>

    <select
        aria-label="Filter by status"
        value={filter}
        onChange={e=>setFilter(e.target.value)}
    >
        <option value="all">All statuses</option>
        {statuses.map(status=>(
            <option key={status} value={status}>
                {status}
            </option>
        ))}
    </select>

</div>

<small>{filtered.length} of {records.length} records</small>

            <button
                disabled={busy}
                onClick={() => execute(load,"Records refreshed")}
            >
                Refresh
            </button>

            {!records.length && <p>No records available.</p>}

            <div style={{
                display:"grid",
                gridTemplateColumns:"repeat(auto-fit,minmax(min(260px,100%),1fr))",
                gap:16,
                marginTop:20
            }}>

                {filtered.map(record => (

                    <article key={record._id} style={{
                        border:"1px solid #aaa",
                        borderRadius:10,
                        padding:16
                    }}>

                        <h3>{record.customerName || record.name}</h3>

                        {type === "orders" && (
                            <>
                                <p>{record.address}</p>
                                <p>Demand: {record.demand}</p>
                                <p>Priority: {record.priority}</p>
                                <p>Status: {record.status}</p>

                                {record.status === "pending" && (
                                    <button
                                        disabled={busy}
                                        onClick={() => {
                                            if (!window.confirm("Cancel this order?")) return;

                                            execute(
                                                () => api(
                                                    token,
                                                    `/orders/${record._id}/cancel`,
                                                    "PATCH"
                                                ),
                                                "Order cancelled"
                                            );
                                        }}
                                    >
                                        Cancel Order
                                    </button>
                                )}
                            </>
                        )}

                        {type === "vehicles" && (
                            <>
                                <p>Registration: {record.registrationNumber}</p>
                                <p>Type: {record.type}</p>
                                <p>Capacity: {record.capacity}</p>
                                <p>Status: {record.status}</p>
                                <p>Driver: {record.driverId ? "Assigned" : "Not assigned"}</p>

                                {record.status !== "assigned" && (
                                    <select
                                        value={record.status}
                                        disabled={busy}
                                        onChange={e => execute(
                                            () => api(
                                                token,
                                                `/vehicles/${record._id}/status`,
                                                "PATCH",
                                                {status:e.target.value}
                                            ),
                                            "Vehicle status updated"
                                        )}
                                    >
                                        <option value="available">Available</option>
                                        <option value="maintenance">Maintenance</option>
                                        <option value="inactive">Inactive</option>
                                    </select>
                                )}
                            </>
                        )}

                        {type === "drivers" && (
                            <>
                                <p>{record.email}</p>
                                <p>Status: {record.active ? "Active" : "Inactive"}</p>

                                {vehicles.some(v => v.driverId === record._id) ? (

                                    <p>
                                        Vehicle: {
                                            vehicles.find(v => v.driverId === record._id)?.name
                                        }
                                    </p>

                                ) : (
                                    <>
                                        <select
                                            disabled={busy}
                                            value={selected[record._id] || ""}
                                            onChange={e => setSelected(previous => ({
                                                ...previous,
                                                [record._id]:e.target.value
                                            }))}
                                        >
                                            <option value="">Select vehicle</option>

                                            {vehicles.filter(v =>
                                                v.status === "available" && !v.driverId
                                            ).map(v => (
                                                <option key={v._id} value={v._id}>
                                                    {v.name} - {v.registrationNumber}
                                                </option>
                                            ))}
                                        </select>

                                        <button
                                            disabled={busy || !selected[record._id] || !record.active}
                                            onClick={() => execute(
                                                () => api(
                                                    token,
                                                    `/drivers/${record._id}/vehicle`,
                                                    "PATCH",
                                                    {vehicleId:selected[record._id]}
                                                ),
                                                "Vehicle assigned"
                                            )}
                                        >
                                            Assign Vehicle
                                        </button>
                                    </>
                                )}
                            </>
                        )}

                    </article>
                ))}

            </div>

        </section>
    );
}

