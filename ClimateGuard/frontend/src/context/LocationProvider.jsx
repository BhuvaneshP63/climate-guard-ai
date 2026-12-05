import { useState } from "react";
import LocationContext from "./LocationContext";

function loadSavedLocation() {
    try {
        const place = JSON.parse(localStorage.getItem("climateguard-location"));
        if (place?.name && Number.isFinite(place.latitude) && Number.isFinite(place.longitude)
            && !Number.isFinite(place.accuracy)) return place;
    } catch { /* Storage may be unavailable. */ }
    return null;
}

export function LocationProvider({ children }) {
    const [location, setLocation] = useState(loadSavedLocation);

    function updateLocation(place) {
        if (place && (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude))) return;
        setLocation(place);
        try {
            if (place && !Number.isFinite(place.accuracy))
                localStorage.setItem("climateguard-location", JSON.stringify(place));
            else localStorage.removeItem("climateguard-location");
        } catch { /* Keep the selection for this session. */ }
    }

    // Keep old function name working too.
    const changeLocation = updateLocation;

    return (
        <LocationContext.Provider
            value={{
                location,

                setDeviceLocation: updateLocation,
                // New/current name
                updateLocation,

                // Backward compatibility
                changeLocation
            }}
        >
            {children}
        </LocationContext.Provider>
    );
}
