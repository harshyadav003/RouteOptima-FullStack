const planFleet = require("./fleetPlanner");
const { locations, distanceMatrix } = require("./distanceMatrix");

const demands = [0, 20, 10, 20, 10];

const vehicles = [
    { id: "Vehicle 1", capacity: 40 },
    { id: "Vehicle 2", capacity: 30 }
];

const result = planFleet(
    distanceMatrix,
    demands,
    vehicles
);

console.log("===== RouteOptima Fleet Planner =====");

for (const vehicle of result.routes) {
    console.log("\nVehicle:", vehicle.id);
    console.log("Route:",
        vehicle.route.map(i => locations[i]).join(" -> ")
    );
    console.log("Load:",
        vehicle.load + "/" + vehicle.capacity, "kg"
    );
    console.log("Distance:", vehicle.totalDistance, "km");
    console.log("Utilization:",
        (vehicle.load / vehicle.capacity * 100).toFixed(2) + "%"
    );
}

console.log("\nTotal Fleet Distance:", result.totalDistance, "km");
console.log("Unassigned Orders:", result.unassigned.length);
console.log("All Deliveries Assigned:", result.complete);
