import { cloneElement } from "react";
import { useState } from "react";
import { useResponsiveSidebar } from "./useResponsiveSidebar";

import {
    LayoutDashboard, Package, Truck, Users,
    Route, Map, Bookmark, PanelLeft,
    ChevronRight, LogOut, UserRound, Building2
} from "lucide-react";

import BusinessOverview from "./BusinessOverview";
import BusinessManager from "./BusinessManager";
import DispatchManager from "./DispatchManager";
import SavedPlans from "./SavedPlans";
import ThemeSelector from "./ThemeSelector";

const personalTabs = [
    ["planner","Route Planner",Map],
    ["plans","Saved Routes",Bookmark]
];

const businessTabs = [
    ["overview","Overview",LayoutDashboard],
    ["orders","Orders",Package],
    ["vehicles","Vehicles",Truck],
    ["drivers","Drivers",Users],
    ["dispatch","Dispatch",Route],
    ["planner","Route Planner",Map],
    ["plans","Saved Plans",Bookmark]
];

export default function BusinessDashboard({auth,children}) {

    const workspace = "business";
    const [page,setPage] = useState("overview");
    const { collapsed, mobileOpen, toggleSidebar, closeMobile, sidebarRef, toggleRef } = useResponsiveSidebar();
    const [restoredPlan,setRestoredPlan] = useState(null);

    function reusePlan(plan) {
        setRestoredPlan(plan);
        setPage("planner");
    }

    const tabs = workspace === "personal"
        ? personalTabs
        : businessTabs;



    return (
        <div className={`ro-dashboard ${collapsed?"ro-collapsed":""}`}>

            {mobileOpen && <div className="op-mobile-backdrop" onClick={closeMobile} aria-hidden="true"/>}
            <aside className="ro-sidebar" id="business-sidebar" ref={sidebarRef} aria-label="Workspace navigation">
                <button type="button" className="op-mobile-close" onClick={closeMobile} aria-label="Close navigation">×</button>

                <div className="ro-brand">
                    <div className="ro-logo">
                        <img src="/logo.png" alt="OptiPath" className="op-dashboard-logo"/>
                    </div>

                    <div className="ro-brand-text">
                        <strong>OptiPath</strong>
                        <small>Intelligent routing</small>
                    </div>
                </div>



                <div className="ro-nav-label">
                    {workspace==="personal"
                        ?"PERSONAL WORKSPACE"
                        :"BUSINESS WORKSPACE"}
                </div>

                <nav className="ro-navigation" onClick={event => { if (event.target.closest("a, button")) closeMobile(); }}>

                    {tabs.map(([id,label,Icon])=>(
                        <button
                            key={id}
                            title={label}
                            aria-label={label}
                            aria-pressed={page===id}
                            className={`ro-nav-item ${page===id?"active":""}`}
                            onClick={()=>setPage(id)}
                        >
                            <Icon size={18}/>
                            <span>{label}</span>
                        </button>
                    ))}

                </nav>

                <div className="ro-sidebar-footer">

                    <div className="ro-profile">

                        <div className="ro-avatar">
                            {auth.user.name.charAt(0).toUpperCase()}
                        </div>

                        <div className="ro-profile-text">
                            <strong>{auth.user.name}</strong>
                            <small>
                                {workspace==="personal"
                                    ?"Personal workspace"
                                    :"Business workspace"}
                            </small>
                        </div>

                    </div>

                    <button
                        className="ro-nav-item"
                        onClick={auth.logout}
                        title="Logout"
                        aria-label="Logout"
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
                            aria-controls="business-sidebar"
                            ref={toggleRef}
                            onClick={toggleSidebar}
                        >
                            <PanelLeft size={19}/>
                        </button>

                        <span>
                            {workspace==="personal"
                                ?"Personal"
                                :"Business"}
                        </span>

                        <ChevronRight size={14}/>

                        <strong>
                            {tabs.find(t=>t[0]===page)?.[1]}
                        </strong>

                    </div>

                    <ThemeSelector/>

                </div>

                <div className="ro-content">

                    {workspace==="business" && page==="overview" && (
                        <BusinessOverview token={auth.token}/>
                    )}

                    {workspace==="business" &&
                        ["orders","vehicles","drivers"].includes(page) && (
                            <BusinessManager
                                key={page}
                                token={auth.token}
                                type={page}
                            />
                    )}

                    {workspace==="business" && page==="dispatch" && (
                        <DispatchManager token={auth.token}/>
                    )}

                    {page==="planner" && cloneElement(children, { workspace, restoredPlan, onPlanRestored:()=>setRestoredPlan(null) })}

                    {page==="plans" && (
                        <SavedPlans token={auth.token} onReuse={reusePlan}/>
                    )}

                </div>
            </div>
        </div>
    );
}

