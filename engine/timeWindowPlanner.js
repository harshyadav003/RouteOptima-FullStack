const { validateMatrix } = require("./routeUtils");

function evaluateSchedule(matrix, route, windows, shift) {
    let time = shift.start;
    let travel = 0;
    let waiting = 0;
    let service = 0;

    const schedule = [];

    for (let i = 1; i < route.length; i++) {
        const stop = route[i];
        const duration = matrix[route[i-1]][stop];

        time += duration;
        travel += duration;

        if (stop === 0) continue;

        const window = windows[stop];
        const arrival = time;

        const serviceStart = Math.max(
            arrival, window.earliest
        );

        if (serviceStart > window.latest) {
            return null;
        }

        const wait = serviceStart - arrival;

        waiting += wait;
        service += window.serviceSeconds;

        time = serviceStart + window.serviceSeconds;

        schedule.push({
            stop,
            arrival,
            serviceStart,
            departure: time,
            waitingSeconds: wait
        });
    }

    if (time > shift.end) return null;

    return {
        schedule,
        travelTimeSeconds: travel,
        waitingSeconds: waiting,
        serviceSeconds: service,
        returnTime: time
    };
}

function planTimeWindows(
    matrix, demands, vehicles, windows, shift
) {
    validateMatrix(matrix, 0);

    const n = matrix.length;

    const validTime = t =>
        Number.isSafeInteger(t) &&
        t >= 0 && t <= 86400;

    if (
        !shift ||
        !validTime(shift.start) ||
        !validTime(shift.end) ||
        shift.start > shift.end
    ) throw new Error("Invalid shift");

    if (
        !Array.isArray(demands) ||
        demands.length !== n ||
        demands[0] !== 0 ||
        !demands.slice(1).every(d =>
            Number.isSafeInteger(d) && d > 0
        )
    ) throw new Error("Invalid demands");

    if (
        !Array.isArray(windows) ||
        windows.length !== n ||
        !windows.slice(1).every(w =>
            w &&
            validTime(w.earliest) &&
            validTime(w.latest) &&
            validTime(w.serviceSeconds) &&
            w.earliest <= w.latest
        )
    ) throw new Error("Invalid time windows");

    if (
        !Array.isArray(vehicles) ||
        !vehicles.length ||
        !vehicles.every(v =>
            v &&
            typeof v.id === "string" &&
            v.id.trim() &&
            Number.isSafeInteger(v.capacity) &&
            v.capacity > 0
        ) ||
        new Set(vehicles.map(v=>v.id)).size !==
            vehicles.length
    ) throw new Error("Invalid vehicles");

    const routes = vehicles.map(v => ({
        ...v,
        load: 0,
        route: [0,0],
        ...evaluateSchedule(
            matrix,[0,0],windows,shift
        )
    }));

    const stops = demands.map((_,i)=>i)
        .slice(1)
        .sort((a,b) =>
            windows[a].latest -
            windows[b].latest ||
            demands[b] - demands[a] ||
            a-b
        );

    const unassigned = [];

    for (const stop of stops) {
        let best = null;

        for (let v = 0; v < routes.length; v++) {
            const vehicle = routes[v];

            if (
                vehicle.load + demands[stop] >
                vehicle.capacity
            ) continue;

            for (
                let p = 1;
                p < vehicle.route.length;
                p++
            ) {
                const candidate = [...vehicle.route];

                candidate.splice(p,0,stop);

                const timing = evaluateSchedule(
                    matrix,candidate,windows,shift
                );

                if (!timing) continue;

                const extra =
                    timing.travelTimeSeconds -
                    vehicle.travelTimeSeconds;

                if (
                    !best ||
                    extra < best.extra ||
                    (
                        extra === best.extra &&
                        timing.returnTime <
                        best.timing.returnTime
                    )
                ) {
                    best = {
                        v,candidate,timing,extra
                    };
                }
            }
        }

        if (!best) {
            unassigned.push(stop);
            continue;
        }

        routes[best.v] = {
            ...routes[best.v],
            route: best.candidate,
            load: routes[best.v].load +
                demands[stop],
            ...best.timing
        };
    }

    return {
        routes,
        unassigned,
        complete: unassigned.length === 0,
        totalTravelTimeSeconds: routes.reduce(
            (sum,v)=>sum+v.travelTimeSeconds,0
        ),
        totalWaitingSeconds: routes.reduce(
            (sum,v)=>sum+v.waitingSeconds,0
        ),
        algorithm: "Time-window constrained insertion"
    };
}

module.exports = planTimeWindows;
module.exports.evaluateSchedule = evaluateSchedule;

