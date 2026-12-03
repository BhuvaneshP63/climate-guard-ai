import { useEffect, useState } from "react";
import { getCurrentWeather } from "../services/weatherApi";

export default function useWeather(
    latitude,
    longitude,
    locationName
) {

    const [weather, setWeather] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {

        let current = true;
        async function fetchWeather() {

            try {

                setLoading(true);
                setError(null);

                const data =
                    await getCurrentWeather(
                        latitude,
                        longitude,
                        locationName
                    );

                if (current) setWeather(data);

            } catch (err) {
                if (!current) return;

                console.error(
                    "Weather error:",
                    err
                );

                setWeather(null);

                setError(
                    err.message ||
                    "Unable to load weather data."
                );

            } finally {

                if (current) setLoading(false);

            }
        }

        fetchWeather();
        return () => { current = false; };

    }, [
        latitude,
        longitude,
        locationName
    ]);

    return {
        weather,
        loading,
        error
    };
}