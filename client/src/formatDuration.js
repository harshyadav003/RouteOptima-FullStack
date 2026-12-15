export function formatDuration(seconds) {
    if (seconds == null || seconds === "") return "N/A";

    const value = Number(seconds);

    if (!Number.isFinite(value) || value < 0) return "N/A";

    const totalMinutes = Math.round(value / 60);

    if (totalMinutes < 60) {
        return `${totalMinutes} min`;
    }

    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    return minutes
        ? `${hours} hr ${minutes} min`
        : `${hours} hr`;
}
