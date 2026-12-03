import { buildApiUrl, fetchJson } from "./api";

export async function getCurrentWeather(
    latitude,
    longitude,
    locationName
) {
    const params = new URLSearchParams();

    if (
        latitude !== undefined &&
        latitude !== null &&
        !Number.isNaN(Number(latitude))
    ) {
        params.set("latitude", latitude);
    }

    if (
        longitude !== undefined &&
        longitude !== null &&
        !Number.isNaN(Number(longitude))
    ) {
        params.set("longitude", longitude);
    }

    if (locationName) {
        params.set("location", locationName);
    }

    const url = buildApiUrl(
        `/api/weather/current?${params.toString()}`
    );

    return fetchJson(
        url,
        undefined,
        "Unable to load weather data."
    );
}