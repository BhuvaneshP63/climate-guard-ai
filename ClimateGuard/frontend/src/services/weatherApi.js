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

    try {
        return await fetchJson(url, undefined, "Unable to load weather data.");
    } catch (error) {
        if (!Number.isFinite(Number(latitude)) || latitude == null ||
            !Number.isFinite(Number(longitude)) || longitude == null) throw error;
        const current = "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,apparent_temperature";
        const query = new URLSearchParams({latitude, longitude, current, timezone:"GMT"});
        const data = await fetchJson("https://api.open-meteo.com/v1/forecast?" + query);
        const values = data?.current;
        if (!values || !current.split(",").every(field => Number.isFinite(values[field]))) throw error;
        return {location:locationName, latitude, longitude, source:"Open-Meteo",
            temperature:values.temperature_2m, humidity:values.relative_humidity_2m,
            windSpeed:values.wind_speed_10m, rainfall:values.precipitation, feelsLike:values.apparent_temperature};
    }
}
