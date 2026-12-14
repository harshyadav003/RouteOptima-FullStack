import { apiFetch } from "./apiFetch.js";
export async function api(token, path, method = "GET", body) {

    const response = await apiFetch(`/api${path}`, {

        method,

        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },

        body: body ? JSON.stringify(body) : undefined
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Request failed");
    }

    return data.data;
}

