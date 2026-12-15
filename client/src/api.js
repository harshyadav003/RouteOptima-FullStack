import { apiFetch } from "./apiFetch.js";

export async function api(token, path, method = "GET", body) {

    let response;

    try {
        response = await apiFetch(`/api${path}`, {
            method,
            headers: {
                "Content-Type": "application/json"
            },
            body: body ? JSON.stringify(body) : undefined
        });
    } catch {
        throw new Error("Unable to connect. Please check your connection.");
    }

    if ([502, 503, 504].includes(response.status)) {
        throw new Error("Server temporarily unavailable. Please try again.");
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(data?.error || "Request failed. Please try again.");
    }

    if (!data) {
        throw new Error("Invalid server response. Please try again.");
    }

    return data.data;
}
