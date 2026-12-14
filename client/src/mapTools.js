import L from "leaflet";
import "./map.css";

export function setupMap(map) {

    const container = map.getContainer();

    const tiles = L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            maxZoom: 19,
            className: "ro-map-tiles",
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }
    ).addTo(map);

    const FullscreenControl = L.Control.extend({

        options: {
            position: "topright"
        },

        onAdd() {

            const wrapper = L.DomUtil.create(
                "div",
                "leaflet-bar ro-map-fullscreen"
            );

            const button = L.DomUtil.create(
                "button",
                "",
                wrapper
            );

            button.type = "button";
            button.title = "Fullscreen map";
            button.setAttribute("aria-label","Fullscreen map");

            button.innerHTML = `
                <svg width="18" height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round">
                    <path d="M8 3H3v5 M16 3h5v5
                             M21 16v5h-5 M3 16v5h5"/>
                </svg>
            `;

            L.DomEvent.disableClickPropagation(wrapper);

            L.DomEvent.on(button,"click",async ()=>{

                try {

                    if(document.fullscreenElement === container){
                        await document.exitFullscreen();
                    } else {
                        await container.requestFullscreen();
                    }

                } catch {
                    button.title = "Fullscreen unavailable";
                    button.setAttribute(
                        "aria-label",
                        "Fullscreen unavailable"
                    );
                }

            });

            return wrapper;
        }
    });

    const fullscreen = new FullscreenControl();

    if(document.fullscreenEnabled){
        map.addControl(fullscreen);
    }

    function resize(){
        map.invalidateSize({pan:false});
    }

    function fullscreenChanged(){

        const button = container.querySelector(
            ".ro-map-fullscreen button"
        );

        const active =
            document.fullscreenElement === container;

        if(button){
            button.title = active
                ? "Exit fullscreen"
                : "Fullscreen map";

            button.setAttribute(
                "aria-label",
                button.title
            );

            button.setAttribute(
                "aria-pressed",
                String(active)
            );
        }

        resize();
    }

    const observer = new ResizeObserver(resize);

    observer.observe(container);

    document.addEventListener(
        "fullscreenchange",
        fullscreenChanged
    );

    map.once("unload",()=>{

        observer.disconnect();

        document.removeEventListener(
            "fullscreenchange",
            fullscreenChanged
        );

    });

    return tiles;
}
