import { Sun, Moon, Monitor } from "lucide-react";
import { useTheme } from "./ThemeContext";

export default function ThemeSelector() {

    const { theme, setTheme } = useTheme();

    const options = [
        ["light", Sun, "Light"],
        ["dark", Moon, "Dark"],
        ["system", Monitor, "System"]
    ];

    return (
        <div className="ro-theme-selector">
            {options.map(([value, Icon, label]) => (
                <button
                    key={value}
                    type="button"
                    title={label}
                    aria-pressed={theme === value}
                    className={theme === value ? "active" : ""}
                    onClick={() => setTheme(value)}
                >
                    <Icon size={15}/>
                    <span>{label}</span>
                </button>
            ))}
        </div>
    );
}
