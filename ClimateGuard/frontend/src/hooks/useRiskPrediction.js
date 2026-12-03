import { useCallback, useEffect, useState } from "react";
import { getCurrentRisk } from "../services/riskApi";

export default function useRiskPrediction() {
    const [risk, setRisk] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchRisk = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const data = await getCurrentRisk();

            setRisk(data);
        } catch (err) {
            console.error("Risk prediction error:", err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        fetchRisk();
    }, [fetchRisk]);

    return {
        risk,
        loading,
        error,
        refreshRisk: fetchRisk
    };
}