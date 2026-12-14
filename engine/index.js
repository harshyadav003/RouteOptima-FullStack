const { locations, distanceMatrix } = require("./distanceMatrix");
const nearestNeighbor = require("./nearestNeighbor");
const twoOpt = require("./twoOpt");
const { routeDistance } = require("./routeUtils");

const originalRoute = [0, 1, 2, 3, 4, 0];
const originalDistance = routeDistance(distanceMatrix, originalRoute);

const greedy = nearestNeighbor(distanceMatrix);
const optimized = twoOpt(distanceMatrix);

const savings = originalDistance === 0 ? 0 :
    ((originalDistance - optimized.totalDistance) / originalDistance) * 100;

console.log("========== RouteOptima ==========");
console.log("Original Distance:", originalDistance, "km");
console.log("Nearest Neighbor:", greedy.totalDistance, "km");
console.log("2-opt Distance:", optimized.totalDistance, "km");

console.log("Final Route:",
    optimized.route.map(i => locations[i]).join(" -> ")
);

console.log("Distance Saved:", savings.toFixed(2) + "%");
