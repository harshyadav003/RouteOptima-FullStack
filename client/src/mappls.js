let loading;

export function loadMappls() {
    if (window.mappls?.Map) {
        return Promise.resolve(window.mappls);
    }

    if (loading) return loading;

    loading = new Promise((resolve, reject) => {
        const key = import.meta.env.VITE_MAPPLS_API_KEY;

        if (!key) {
            reject(new Error("Mappls Web API key missing"));
            return;
        }

        const script = document.createElement("script");

        script.src =
            "https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=" +
            encodeURIComponent(key);

        script.async = true;

        script.onload = () => resolve(window.mappls);

        script.onerror = () => {
            loading = null;
            script.remove();
            reject(new Error("Mappls SDK could not load"));
        };

        document.head.appendChild(script);
    });

    return loading;
}
