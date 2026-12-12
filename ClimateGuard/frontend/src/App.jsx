import DashboardLayout from "./components/layout/DashboardLayout";
import {useEffect} from "react";
import {monitorAlerts} from "./services/backgroundAlerts";
import {
    BrowserRouter,
    Navigate,
    Route,
    Routes
} from "react-router-dom";

import Dashboard from "./pages/Dashboard";
import RiskPrediction from "./pages/RiskPrediction";
import Weather from "./pages/Weather";
import History from "./pages/History";
import Settings from "./pages/Settings";
import Help from "./pages/Help";
import SafeRoute from "./pages/SafeRoute";
import {SharedLocation,Reports} from "./components/TravelTools";

import { LocationProvider } from "./context/LocationProvider";

function App() {
    useEffect(monitorAlerts, []);
    return (
        <BrowserRouter>

            <LocationProvider>

                <Routes>

                    <Route path="/share" element={<SharedLocation/>}/>
                    <Route element={<DashboardLayout />}>
                        <Route path="/reports" element={<Reports/>}/>

                        <Route
                            path="/"
                            element={<Dashboard />}
                        />

                        <Route
                            path="/dashboard"
                            element={<Dashboard />}
                        />

                        <Route
                            path="/map"
                            element={<Navigate to={{ pathname: "/route", search: window.location.search }} replace />}
                        />

                        <Route
                            path="/route"
                            element={<SafeRoute />}
                        />

                        <Route
                            path="/risk"
                            element={<RiskPrediction />}
                        />

                        <Route
                            path="/weather"
                            element={<Weather />}
                        />

                        <Route
                            path="/history"
                            element={<History />}
                        />

                        <Route
                            path="/settings"
                            element={<Settings />}
                        />

                        <Route
                            path="/help"
                            element={<Help />}
                        />

                        <Route
                            path="*"
                            element={<Navigate to="/" replace />}
                        />

                    </Route>

                </Routes>

            </LocationProvider>

        </BrowserRouter>
    );
}

export default App;
