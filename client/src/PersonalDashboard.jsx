import { formatDuration } from "./formatDuration";
import {
    Route, Map, Bookmark, LogOut,
    PanelLeft, ChevronRight
} from "lucide-react";

import { useState } from "react";
import { useResponsiveSidebar } from "./useResponsiveSidebar";
import { NavLink, Routes, Route as PageRoute, Navigate, useNavigate } from "react-router-dom";

import App from "./App";
import SavedPlans from "./SavedPlans";
import ThemeSelector from "./ThemeSelector";

export default function PersonalDashboard({ auth }) {

    const { collapsed, mobileOpen, toggleSidebar, closeMobile, sidebarRef, toggleRef } = useResponsiveSidebar();
    const [restoredPlan,setRestoredPlan] = useState(null);

    const navigate = useNavigate();

    function reusePlan(plan){
        setRestoredPlan(plan);
        navigate("/personal/planner");
    }

    return (
        <div className={`ro-dashboard ${collapsed?"ro-collapsed":""}`}>

            {mobileOpen && <div className="op-mobile-backdrop" onClick={closeMobile} aria-hidden="true"/>}
            <aside className="ro-sidebar" id="personal-sidebar" ref={sidebarRef} aria-label="Workspace navigation">
                <button type="button" className="op-mobile-close" onClick={closeMobile} aria-label="Close navigation">×</button>

                <div className="ro-brand">
                    <div className="ro-logo">
                        <img src="/logo.png" alt="OptiPath" className="op-dashboard-logo"/>
                    </div>

                    <div className="ro-brand-text">
                        <strong>OptiPath</strong>
                        <small>Personal workspace</small>
                    </div>
                </div>

                <div className="ro-nav-label">
                    PERSONAL WORKSPACE
                </div>

                <nav className="ro-navigation" onClick={event => { if (event.target.closest("a, button")) closeMobile(); }}>

                    <NavLink
                        to="/personal/planner"
                        className="ro-nav-item"
                        title="Route Planner"
                    >
                        <Map size={18}/>
                        <span>Route Planner</span>
                    </NavLink>

                    <NavLink
                        to="/personal/saved-routes"
                        className="ro-nav-item"
                        title="Saved Routes"
                    >
                        <Bookmark size={18}/>
                        <span>Saved Routes</span>
                    </NavLink>

                </nav>

                <div className="ro-sidebar-footer">

                    <div className="ro-profile">
                        <div className="ro-avatar">
                            {auth.user.name.charAt(0).toUpperCase()}
                        </div>

                        <div className="ro-profile-text">
                            <strong>{auth.user.name}</strong>
                            <small>Personal account</small>
                        </div>
                    </div>

                    <button
                        className="ro-nav-item"
                        onClick={auth.logout}
                    >
                        <LogOut size={18}/>
                        <span>Logout</span>
                    </button>

                </div>

            </aside>

            <div className="ro-workspace" inert={mobileOpen || undefined}>

                <div className="ro-topbar">

                    <div className="ro-breadcrumb">

                        <button
                            className="ro-icon-button"
                            aria-label="Toggle navigation"
                            aria-expanded={!collapsed}
                            aria-controls="personal-sidebar"
                            ref={toggleRef}
                            onClick={toggleSidebar}
                        >
                            <PanelLeft size={19}/>
                        </button>

                        <span>Personal</span>
                        <ChevronRight size={14}/>
                        <strong>Workspace</strong>

                    </div>

                    <ThemeSelector/>

                </div>

                <div className="ro-content">

                    <Routes>

                        <PageRoute
                            index
                            element={<Navigate to="planner" replace/>}
                        />

                        <PageRoute
                            path="planner"
                            element={
                                <App
                                    auth={auth}
                                    workspace="personal"
                                    restoredPlan={restoredPlan}
    onPlanRestored={()=>setRestoredPlan(null)}
                                />
                            }
                        />

                        <PageRoute
                            path="saved-routes"
                            element={
                                <SavedPlans
                                    token={auth.token}
                                    onReuse={reusePlan}
                                />
                            }
                        />

                        <PageRoute
                            path="*"
                            element={<Navigate to="/personal/planner" replace/>}
                        />

                    </Routes>

                </div>

            </div>

        </div>
    );
}





import "./result-polish.css";

