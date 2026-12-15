import { useEffect, useRef, useState } from "react";

const breakpoint = "(max-width: 900px)";
export function useResponsiveSidebar() {
    const [mobile, setMobile] = useState(() => window.matchMedia(breakpoint).matches);
    const [desktopCollapsed, setDesktopCollapsed] = useState(false);
    const [open, setOpen] = useState(false);
    const sidebarRef = useRef(null);
    const toggleRef = useRef(null);
    const mobileOpen = mobile && open;
    useEffect(() => {
        const media = window.matchMedia(breakpoint);
        const update = () => { setMobile(media.matches); setOpen(false); };
        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, []);
    useEffect(() => {
        if (!mobileOpen) return;
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        sidebarRef.current?.querySelector(".op-mobile-close")?.focus();
        function keydown(event) {
            if (event.key === "Escape") { event.preventDefault(); setOpen(false); }
            if (event.key === "Tab") {
                const items = [...(sidebarRef.current?.querySelectorAll('a[href], button:not([disabled])') || [])].filter(el => el.getClientRects().length);
                if (!items.length) return;
                const first = items[0], last = items[items.length - 1];
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }
        }
        document.addEventListener("keydown", keydown);
        return () => {
            document.body.style.overflow = previous;
            document.removeEventListener("keydown", keydown);
            requestAnimationFrame(() => toggleRef.current?.focus());
        };
    }, [mobileOpen]);
    return {
        collapsed: mobile ? !open : desktopCollapsed,
        mobileOpen, sidebarRef, toggleRef,
        toggleSidebar: () => mobile ? setOpen(v => !v) : setDesktopCollapsed(v => !v),
        closeMobile: () => setOpen(false)
    };
}
