import { apiFetch } from "./apiFetch.js";
import { useState } from "react";

export default function SavePlan({ token, input, result, mode = "single" }) {

    const [title, setTitle] = useState("");
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    if (!result) return null;

    async function save() {

        setSaving(true);
        setMessage("");

        try {

            const response = await apiFetch("/api/plans", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    title: title.trim(),
                    mode,
                    input,
                    result
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Save failed");
            }

            setMessage("Route plan saved successfully");
            setTitle("");

        } catch (err) {
            setMessage(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <section style={{ padding: 15 }}>

            <h3>Save Route Plan</h3>

            <input
                placeholder="Enter plan name"
                value={title}
                maxLength={120}
                onChange={e => setTitle(e.target.value)}
            />

            <button
                onClick={save}
                disabled={saving || !title.trim()}
            >
                {saving ? "Saving..." : "Save Plan"}
            </button>

            {message && <p role="status">{message}</p>}

        </section>
    );
}

