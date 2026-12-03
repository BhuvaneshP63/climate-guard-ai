import { createContext, useContext } from "react";

const LocationContext = createContext(null);

export function useLocationContext() {
    const context = useContext(LocationContext);
    if (!context) throw new Error("LocationProvider is required");
    return context;
}

export { useLocationContext as useLocation };
export default LocationContext;
