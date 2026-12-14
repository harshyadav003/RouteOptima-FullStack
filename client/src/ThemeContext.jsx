import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {

    const [theme, setTheme] = useState(() => {
        const saved = localStorage.getItem("routeoptima-theme");
        return ["light", "dark", "system"].includes(saved)
            ? saved
            : "dark";
    });

    useEffect(() => {

        const media = window.matchMedia("(prefers-color-scheme: dark)");

        function applyTheme() {
            const resolved = theme === "system"
                ? (media.matches ? "dark" : "light")
                : theme;

            document.documentElement.dataset.theme = resolved;
            document.documentElement.style.colorScheme = resolved;

            localStorage.setItem("routeoptima-theme", theme);
        }

        applyTheme();

        media.addEventListener("change", applyTheme);

        return () => {
            media.removeEventListener("change", applyTheme);
        };

    }, [theme]);

    return (
        <ThemeContext.Provider value={{ theme, setTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    return useContext(ThemeContext);
}
