import { useState } from "react";
import { getSafeRoute } from "../services/routeApi";

export default function useSafeRoute() {
    const [route, setRoute] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const findSafeRoute = async (start, destination) => {
        try {
            setLoading(true);
            setError(null);

            const data = await getSafeRoute(start, destination);

            setRoute(data);

            return data;
        } catch (err) {
            console.error("Safe route error:", err);

            setError(err.message || "Unable to find safe route");
            setRoute(null);

            throw err;
        } finally {
            setLoading(false);
        }
    };

    return {
        route,
        loading,
        error,
        findSafeRoute,
    };
}