const fs = require("node:fs");
const path = require("node:path");

const getRoadMatrix = require("../server/roadMatrix");
const planRoute = require("./planRoute");
const { routeDistance } = require("./routeUtils");

async function main() {
    const inputFile = process.argv[2];

    if (!inputFile) {
        throw new Error("Provide a locations JSON file");
    }

    const locations = JSON.parse(
        fs.readFileSync(
            path.resolve(inputFile), "utf8"
        ).replace(/^\uFEFF/, "")
    );

    console.log("Fetching real road distances...");

    const { distances, durations } =
        await getRoadMatrix(locations);

    const result = planRoute(distances);

    const travelTime =
        routeDistance(durations, result.route);

    console.log("\n========== RouteOptima ==========");
    console.log("Total Locations:", locations.length);
    console.log("Deliveries:", locations.length - 1);
    console.log("Selected:", result.selectedAlgorithm);

    console.log("Original:",
        (result.originalDistance / 1000).toFixed(2), "km");

    console.log("Nearest Neighbor:",
        (result.greedyDistance / 1000).toFixed(2), "km");

    console.log("2-opt:",
        (result.twoOptDistance / 1000).toFixed(2), "km");

    console.log("Final Distance:",
        (result.totalDistance / 1000).toFixed(2), "km");

    console.log("Final Route:",
        result.route.map(i => locations[i].name).join(" -> "));

    console.log("Estimated Travel Time:",
        (travelTime / 60).toFixed(2), "minutes");

    console.log("Distance Saved:",
        result.savingsPercentage.toFixed(2) + "%");
}

main().catch(error => {
    console.error("RouteOptima Error:", error.message);
    process.exitCode = 1;
});
