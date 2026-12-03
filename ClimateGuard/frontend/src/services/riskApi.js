import { buildApiUrl, fetchJson } from "./api";

export async function getCurrentRisk(location = "Chennai", signal, place) {

    if (!location?.trim()) {
        throw new Error("Please enter a location.");
    }

    const params = new URLSearchParams({ location: location.trim() });
    if (place) {
        params.set("latitude", place.latitude);
        params.set("longitude", place.longitude);
    }
    const url = buildApiUrl("/api/risk/current?" + params);

    console.log("Risk API:", url);

    const data = await fetchJson(
        url,
        { signal },
        "Unable to load risk data."
    );

    if (!data) {
        throw new Error(
            "No risk data received."
        );
    }

    if (data.error) {
        throw new Error(data.error);
    }

    return {
        location:
            data.location ?? location,

        displayName:
            data.displayName ?? location,

        latitude:
            Number(data.latitude ?? 0),

        longitude:
            Number(data.longitude ?? 0),

        riskScore:
            Number(data.riskScore ?? 0),

        riskLevel:
            data.riskLevel ?? "Unknown",

        floodProbability:
            Number(
                data.floodProbability ?? 0
            ),

        waterloggingProbability:
            Number(
                data.waterloggingProbability ?? 0
            ),

        heatRisk:
            Number(
                data.heatRisk ?? 0
            ),

        summary:
            data.summary ??
            "Current climate risk information is available."
    };
}