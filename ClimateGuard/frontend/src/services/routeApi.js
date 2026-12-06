import { buildApiUrl, fetchJson } from "./api";

// ======================================================
// CREATE ROUTE DETAILS
// ======================================================

function createRouteDetails(routeNumber, coordinates, values = {}) {
    return {
        routeNumber,

        geometry: {
            type: "LineString",
            coordinates: Array.isArray(coordinates)
                ? coordinates
                : []
        },

        riskScore: Number(values.riskScore ?? 0),

        distanceKm: Number(values.distanceKm ?? 0),

        durationMinutes: Number(
            values.durationMinutes ?? 0
        ),

        riskLevel:
            values.riskLevel || "Unknown",

        floodRisk:
            values.floodRisk || "Unknown",

        heatRisk:
            values.heatRisk || "Unknown",

        climateScore: Number(
            values.climateScore ?? 0
        ),

        safetyScore: Number(
            values.safetyScore ?? 0
        )
    };
}


// ======================================================
// GET SAFE ROUTE
// ======================================================

export async function getSafeRoute(start, destination, startPlace, destinationPlace, mode = "car", stops = [], preferences = {}) {

    if (!start?.trim()) {
        throw new Error(
            "Please enter a starting location."
        );
    }

    if (!destination?.trim()) {
        throw new Error(
            "Please enter a destination."
        );
    }


    const params = new URLSearchParams({ mode, start: start.trim(), destination: destination.trim() });
    if (mode === "motorcycle") {
        for (const key of ["use_highways", "use_tolls"]) if (preferences[key]) params.set(key, "avoid");
    }
    if (stops.length) params.set("stops", stops.map(p => [p.latitude,p.longitude].join(",")).join(";"));
    for (const [key, place] of [["startPoint", startPlace], ["destinationPoint", destinationPlace]]) {
        if (place) params.set(key, [place.latitude, place.longitude].join(","));
    }
    const url = buildApiUrl("/api/safe-route?" + params);

    console.log(
        "Safe Route Request:",
        url
    );


    const payload = await fetchJson(
        url,
        undefined,
        "Unable to calculate safe route."
    );


    console.log(
        "Safe Route Backend Response:",
        payload
    );


    if (!payload) {
        throw new Error(
            "No route data received from server."
        );
    }


    if (payload.error) {
        throw new Error(payload.error);
    }


    // ==================================================
    // SAFEST ROUTE
    // ==================================================

    if (payload.safestRoute === null && !payload.allRoutes?.length) {
        throw new Error(payload.recommendation || "Insufficient forecast coverage.");
    }

    const backendSafestRoute =
        payload?.safestRoute || payload.allRoutes?.[0] || null;


    const safestCoordinates =
        backendSafestRoute?.geometry?.coordinates ||
        payload?.geometry?.coordinates ||
        payload?.route ||
        payload?.coordinates ||
        [];


    if (
        !Array.isArray(safestCoordinates) ||
        safestCoordinates.length < 2
    ) {
        throw new Error(
            "The routing service returned invalid road geometry."
        );
    }


    const safestRoute = {
        ...createRouteDetails(
            backendSafestRoute?.routeNumber || 1,
            safestCoordinates,
            backendSafestRoute || payload
        ),

        ...backendSafestRoute,

        geometry: {
            type: "LineString",
            coordinates: safestCoordinates
        }
    };


    // ==================================================
    // ALL ROUTES
    // ==================================================

    const backendRoutes =
        Array.isArray(payload?.allRoutes)
            ? payload.allRoutes
            : [safestRoute];


    const allRoutes = backendRoutes
        .map((item, index) => {

            const coordinates =
                item?.geometry?.coordinates ||
                [];


            return {
                ...createRouteDetails(
                    item?.routeNumber ||
                        index + 1,

                    coordinates,

                    item
                ),

                ...item,

                geometry: {
                    type: "LineString",
                    coordinates
                }
            };
        })
        .filter(
            route =>
                Array.isArray(
                    route.geometry?.coordinates
                ) &&
                route.geometry.coordinates.length >= 2
        );


    // ==================================================
    // MAKE SURE SAFEST ROUTE EXISTS IN ALL ROUTES
    // ==================================================

    if (allRoutes.length === 0) {
        allRoutes.push(safestRoute);
    }


    // ==================================================
    // FINAL RESPONSE
    // ==================================================

    return {
        ...payload,

        safestRoute,
        hasRecommendation: Boolean(payload.safestRoute),

        allRoutes,

        recommendation:
            payload?.recommendation ||
            `Take the lowest-risk route from ${start} to ${destination}.`
    };
}
