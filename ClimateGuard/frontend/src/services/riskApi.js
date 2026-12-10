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

    if (!data.forecastSource || !Number.isFinite(data.climateScore)) throw Error("Forecast unavailable");
    return data;
}
