import { useState, useEffect } from "react";
import {
    Route, Mail, LockKeyhole, User,
    Eye, EyeOff, ArrowRight, LoaderCircle,
    ShieldCheck, Truck, Package, AlertCircle
} from "lucide-react";

import ThemeSelector from "./ThemeSelector";
import "./auth.css";

function RouteVisual() {
    const stops = [
        [70,280],
        [155,175],
        [290,175],
        [290,75],
        [420,75]
    ];

    return (
        <div className="ra-visual">

            <svg viewBox="0 0 480 350"
                className="ra-network"
                aria-hidden="true">

                <defs>
                    <pattern id="ra-grid"
                        width="32" height="32"
                        patternUnits="userSpaceOnUse">

                        <path
                            d="M32 0H0V32"
                            fill="none"
                            stroke="currentColor"
                            strokeOpacity=".09"
                        />
                    </pattern>

                    <radialGradient id="ra-glow">
                        <stop offset="0%" stopColor="#10b981" stopOpacity=".35"/>
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0"/>
                    </radialGradient>
                </defs>

                <rect width="480" height="350" fill="url(#ra-grid)"/>
                <ellipse cx="250" cy="170" rx="240" ry="175" fill="url(#ra-glow)"/>

                <g className="ra-secondary-roads">
                    <path d="M0 100H480 M0 230H480"/>
                    <path d="M110 0V350 M355 0V350"/>
                    <path d="M0 325L480 30"/>
                    <path d="M0 30L480 310"/>
                    <path d="M40 0V145H480"/>
                </g>

                <path
                    d="M70 280H155V175H290V75H420"
                    className="ra-route-glow"
                />

                <path
                    d="M70 280H155V175H290V75H420"
                    className="ra-route-line"
                />

                <path
                    d="M70 280H155V175H290V75H420"
                    className="ra-route-motion"
                />

                {stops.map(([x,y],i)=>(
                    <g key={i}>
                        <circle
                            cx={x} cy={y} r="17"
                            fill="#10b981"
                            opacity=".13"
                            className="ra-node-pulse"
                            style={{animationDelay:`${i*.4}s`}}
                        />

                        <circle
                            cx={x} cy={y} r="7"
                            className="ra-node"
                        />

                        <text
                            x={x}
                            y={y-24}
                            textAnchor="middle"
                            className="ra-map-label"
                        >
                            {i===0?"DEPOT":`STOP 0${i}`}
                        </text>
                    </g>
                ))}

            </svg>

            <div className="ra-visual-caption">
                <span className="ra-live-dot"/>
                Route network illustration
            </div>

        </div>
    );
}

export default function AuthGate({ children }) {

    const [user,setUser] = useState(null);
    const [token,setToken] = useState("");
    const [checkingSession,setCheckingSession] = useState(true);

    useEffect(() => {

        const saved = sessionStorage.getItem("routeoptima-session");

        if(!saved){
            setCheckingSession(false);
            return;
        }

        async function restoreSession(){

            try{

                const response = await fetch("/api/auth/me",{
                    headers:{
                        Authorization:`Bearer ${saved}`
                    }
                });

                const data = await response.json();

                if(!response.ok || !data.user){
                    throw new Error("Session expired");
                }

                setUser(data.user);
                setToken(saved);

            }catch{

                sessionStorage.removeItem("routeoptima-session");

            }finally{

                setCheckingSession(false);
            }
        }

        restoreSession();

    },[]);
    const [register,setRegister] = useState(false);
    const [accountType,setAccountType] = useState("personal");

    const [name,setName] = useState("");
    const [email,setEmail] = useState("");
    const [password,setPassword] = useState("");

    const [showPassword,setShowPassword] = useState(false);
    const [error,setError] = useState("");
    const [loading,setLoading] = useState(false);

    async function submit(event) {

        event.preventDefault();

        if(loading) return;

        setError("");
        setLoading(true);

        try {

            const endpoint = register ? "register" : "login";

            const response = await fetch(`/api/auth/${endpoint}`,{
                method:"POST",
                headers:{
                    "Content-Type":"application/json"
                },
                body:JSON.stringify(
                    register
                        ? {name,email,password,accountType}
                        : {email,password}
                )
            });

            const data = await response.json();

            if(!response.ok){
                throw new Error(
                    data.error || "Authentication failed"
                );
            }

            setUser(data.user);
            setToken(data.token);
            sessionStorage.setItem("routeoptima-session",data.token);

        }catch(err){

            setError(err.message==="Failed to fetch"
                ?"Unable to connect to the server. Try again."
                :err.message
            );

        }finally{

            setPassword("");
            setShowPassword(false);
            setLoading(false);

        }
    }

    function logout(){
        setEmail("");
        setName("");
        sessionStorage.removeItem("routeoptima-session");
        setUser(null);
        setToken("");
        setPassword("");
        setError("");
        setRegister(false);
        setShowPassword(false);
    }

    useEffect(()=>{

        if(!token) return;

        function checkExpiry(){

            try{

                const encoded = token.split(".")[1]
                    .replace(/-/g,"+")
                    .replace(/_/g,"/");

                const payload = JSON.parse(atob(encoded));

                if(!payload.exp || payload.exp*1000 <= Date.now()){
                    logout();
                    setError("Session expired. Please sign in again.");
                }

            }catch{
                logout();
            }
        }

        checkExpiry();

        const timer = setInterval(checkExpiry,1000);

        return ()=>clearInterval(timer);

    },[token]);

    function switchMode(){
        setRegister(previous=>!previous);
        setPassword("");
        setError("");
        setShowPassword(false);
    }

    if(checkingSession){
        return (
            <div className="ra-session-loading">
                <Route size={36}/>
                <h2>RouteOptima</h2>
                <LoaderCircle size={24} className="ra-spinner"/>
                <p>Restoring your workspace...</p>
            </div>
        );
    }

    if(user){
        return (
            <>
                {user.role==="driver" && (
                    <header className="ra-driver-header">
                        <div className="ra-brand">
                            <Route size={22}/>
                            <strong>RouteOptima</strong>
                        </div>

                        <div className="ra-driver-actions">
                            <span>{user.name}</span>
                            <ThemeSelector/>
                            <button onClick={logout}>
                                Logout
                            </button>
                        </div>
                    </header>
                )}

                {children({user,token,logout})}
            </>
        );
    }

    return (
        <div className="ra-shell">

            <div className="ra-topbar">

                <div className="ra-brand">
                    <div className="ra-logo">
                        <Route size={23}/>
                    </div>

                    <div>
                        <strong>RouteOptima</strong>
                        <small>Intelligent routing platform</small>
                    </div>
                </div>

                <ThemeSelector/>

            </div>

            <div className="ra-layout">

                <div className="ra-showcase">

                    <div className="ra-showcase-content">

                        <div className="ra-eyebrow">
                            <span className="ra-live-dot"/>
                            INTELLIGENT ROUTE OPTIMIZATION
                        </div>

                        <h1>
                            Every journey.
                            <br/>
                            <span>A smarter route.</span>
                        </h1>

                        <p>
                            Optimize your journeys, explore efficient routes,
                            and manage multiple destinations in one workspace.
                        </p>

                        <RouteVisual/>

                        <div className="ra-features">

                            <div>
                                <Route size={19}/>
                                <span>Route optimization</span>
                            </div>

                            <div>
                                <Truck size={19}/>
                                <span>Fleet management</span>
                            </div>

                            <div>
                                <Package size={19}/>
                                <span>Multi-stop planning</span>
                            </div>

                        </div>

                    </div>

                </div>

                <div className="ra-auth-area">

                    <div className="ra-auth-card">

                        <div className="ra-auth-heading">

                            <span className="ra-eyebrow">
                                {register
                                    ?"CREATE YOUR WORKSPACE"
                                    :"YOUR WORKSPACE"}
                            </span>

                            <h2>
                                {register
                                    ?"Create your account"
                                    :"Welcome back"}
                            </h2>

                            <p>
                                {register
                                    ?"Create your RouteOptima account."
                                    :"Sign in to your intelligent routing workspace."}
                            </p>

                        </div>

                        <form onSubmit={submit}
                            className="ra-form">

    {register && (
        <div className="ra-account-selector">

            <label>Account type</label>

            <button
                type="button"
                disabled={loading}
                aria-pressed={accountType==="personal"}
                className={accountType==="personal"?"active":""}
                onClick={()=>setAccountType("personal")}
            >
                <strong>Personal account</strong>
                <small>For individual journeys and route planning</small>
            </button>

            <button
                type="button"
                disabled={loading}
                aria-pressed={accountType==="business"}
                className={accountType==="business"?"active":""}
                onClick={()=>setAccountType("business")}
            >
                <strong>Business account</strong>
                <small>For fleet and operations management</small>
            </button>

        </div>
    )}

                            {register && (
                                <label className="ra-field">
                                    Full name

                                    <div className="ra-input">
                                        <User size={18}/>

                                        <input
                                            value={name}
                                            onChange={e=>setName(e.target.value)}
                                            placeholder="Enter your full name"
                                            autoComplete="name"
                                            maxLength={100}
                                            disabled={loading}
                                            required
                                        />
                                    </div>
                                </label>
                            )}

                            <label className="ra-field">

                                Email address

                                <div className="ra-input">
                                    <Mail size={18}/>

                                    <input
                                        type="email"
                                        value={email}
                                        onChange={e=>setEmail(e.target.value)}
                                        placeholder="you@example.com"
                                        autoComplete="email"
                                        disabled={loading}
                                        required
                                    />
                                </div>

                            </label>

                            <label className="ra-field">

                                Password

                                <div className="ra-input">

                                    <LockKeyhole size={18}/>

                                    <input
                                        type={showPassword?"text":"password"}
                                        value={password}
                                        onChange={e=>setPassword(e.target.value)}
                                        placeholder="Enter your password"
                                        minLength={12}
                                        maxLength={128}
                                        autoComplete={register
                                            ?"new-password"
                                            :"current-password"}
                                        disabled={loading}
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="ra-password-toggle"
                                        onClick={()=>setShowPassword(v=>!v)}
                                        aria-label={showPassword
                                            ?"Hide password"
                                            :"Show password"}
                                        disabled={loading}
                                    >
                                        {showPassword
                                            ?<EyeOff size={18}/>
                                            :<Eye size={18}/>}
                                    </button>

                                </div>

                                {register && (
                                    <small>Use at least 12 characters.</small>
                                )}

                            </label>

                            {error && (
                                <div className="ra-error" role="alert">
                                    <AlertCircle size={18}/>
                                    <span>{error}</span>
                                </div>
                            )}

                            <button
                                type="submit"
                                className="ra-submit"
                                disabled={loading}
                            >
                                {loading ? (
                                    <>
                                        <LoaderCircle
                                            size={18}
                                            className="ra-spinner"
                                        />
                                        Please wait...
                                    </>
                                ) : (
                                    <>
                                        {register?"Create account":"Sign in"}
                                        <ArrowRight size={18}/>
                                    </>
                                )}
                            </button>

                        </form>

                        <div className="ra-switch">

                            <span>
                                {register
                                    ?"Already have an account?"
                                    :"New to RouteOptima?"}
                            </span>

                            <button
                                type="button"
                                disabled={loading}
                                onClick={switchMode}
                            >
                                {register?"Sign in":"Create account"}
                            </button>

                        </div>

                        <div className="ra-security">
                            <ShieldCheck size={16}/>
                            Account authentication
                        </div>

                    </div>

                </div>

            </div>

            <div className="ra-footer">
                <span>RouteOptima</span>
                <span>Plan smarter. Travel efficiently.</span>
            </div>

        </div>
    );
}





