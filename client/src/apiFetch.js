export function apiFetch(path, options = {}) {

    const headers = new Headers(options.headers || {});

    headers.delete("Authorization");
    headers.set("X-Requested-With","RouteOptima");

    return fetch(path,{
        ...options,
        credentials:"same-origin",
        headers
    });
}
