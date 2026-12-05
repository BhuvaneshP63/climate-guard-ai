import { useState } from "react";
import LocationContext from "./LocationContext";

const DEFAULT_LOCATION = {
    name: "Coimbatore, Tamil Nadu",
    latitude: 11.0168,
    longitude: 76.9558
};

function loadSavedLocation() {
    try {
        const saved = localStorage.getItem("climateguard-location");

        if (!saved) {
            return DEFAULT_LOCATION;
        }

        // New format: JSON object
        try {
            const parsed = JSON.parse(saved);

            if (
                parsed &&
                typeof parsed === "object" &&
                parsed.name
            ) {
                if (Number.isFinite(parsed.accuracy)) return DEFAULT_LOCATION;
                return {
                    name: parsed.name,
                    accuracy: parsed.accuracy,
                    latitude: Number(
                        parsed.latitude ?? DEFAULT_LOCATION.latitude
                    ),
                    longitude: Number(
                        parsed.longitude ?? DEFAULT_LOCATION.longitude
                    )
                };
            }
        } catch {
            // Old format was plain string.
            // Keep compatibility with it.
        }

        // Old localStorage format
        if (typeof saved === "string") {
            return {
                ...DEFAULT_LOCATION,
                name: saved
            };
        }

        return DEFAULT_LOCATION;

    } catch (error) {
        console.error(
            "Unable to load saved location:",
            error
        );

        return DEFAULT_LOCATION;
    }
}

export function LocationProvider({ children }) {

    const [location, setLocation] = useState(
        loadSavedLocation
    );

    const updateLocation = (newLocation) => {

        if (!newLocation) {
            return;
        }

        let normalizedLocation;

        // If LocationSelector sends an object
        if (typeof newLocation === "object") {

            normalizedLocation = {
                accuracy: newLocation.accuracy,
                name:
                    newLocation.name ||
                    newLocation.display_name ||
                    "Selected Location",

                latitude: Number(
                    newLocation.latitude ??
                    newLocation.lat ??
                    DEFAULT_LOCATION.latitude
                ),

                longitude: Number(
                    newLocation.longitude ??
                    newLocation.lon ??
                    DEFAULT_LOCATION.longitude
                )
            };

        } else {

            // If some old page sends only a string
            normalizedLocation = {
                ...DEFAULT_LOCATION,
                name: String(newLocation)
            };
        }

        setLocation(normalizedLocation);

        if (Number.isFinite(normalizedLocation.accuracy)) return;
        localStorage.setItem(
            "climateguard-location",
            JSON.stringify(normalizedLocation)
        );
    };

    // Keep old function name working too.
    const changeLocation = updateLocation;

    return (
        <LocationContext.Provider
            value={{
                location,

                setDeviceLocation: setLocation,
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
