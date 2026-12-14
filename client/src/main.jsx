import React, { Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";

import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import AuthGate from "./AuthGate.jsx";
import { ThemeProvider } from "./ThemeContext.jsx";

import "leaflet/dist/leaflet.css";
import "./index.css";
import "./theme.css";
import "./dashboard.css";

const App = lazy(()=>import("./App.jsx"));
const PersonalDashboard = lazy(()=>import("./PersonalDashboard.jsx"));
const BusinessDashboard = lazy(()=>import("./BusinessDashboard.jsx"));
const DriverDashboard = lazy(()=>import("./DriverDashboard.jsx"));

function ProtectedWorkspace({auth}) {

    const role = auth.user.role;

    const destination = {
        personal:"/personal",
        owner:"/business",
        driver:"/driver"
    }[role];

    if(!destination){
        return <button onClick={auth.logout}>Invalid account - Logout</button>;
    }

    return (
        <Suspense fallback={
            <div className="ra-session-loading">
                <h2>RouteOptima</h2>
                <p>Loading workspace...</p>
            </div>
        }>

            <Routes>

                <Route path="/personal/*" element={
                    role==="personal"
                        ? <PersonalDashboard auth={auth}/>
                        : <Navigate to={destination} replace/>
                }/>

                <Route path="/business/*" element={
                    role==="owner"
                        ? (
                            <BusinessDashboard auth={auth}>
                                <App auth={auth} workspace="business"/>
                            </BusinessDashboard>
                        )
                        : <Navigate to={destination} replace/>
                }/>

                <Route path="/driver/*" element={
                    role==="driver"
                        ? <DriverDashboard auth={auth}/>
                        : <Navigate to={destination} replace/>
                }/>

                <Route path="*" element={
                    <Navigate to={destination} replace/>
                }/>

            </Routes>

        </Suspense>
    );
}

createRoot(document.getElementById("root")).render(
    <React.StrictMode>
        <BrowserRouter>
            <ThemeProvider>
                <AuthGate>
                    {auth=><ProtectedWorkspace auth={auth}/>}
                </AuthGate>
            </ThemeProvider>
        </BrowserRouter>
    </React.StrictMode>
);
