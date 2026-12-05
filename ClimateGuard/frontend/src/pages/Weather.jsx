import {
    CloudRain,
    CloudSun,
    Droplets,
    Eye,
    Wind,
    Thermometer,
    RefreshCw
} from "lucide-react";

import useWeather from "../hooks/useWeather";
import { useLocation } from "../context/LocationContext";
import LocationMap from "../components/LocationMap";

import { readPreferences, formatTemperature } from "../services/preferences";

function Weather() {
    const { unit } = readPreferences();

    const { location } = useLocation();

    // ------------------------------------------------------
    // Support both:
    //
    // 1. String:
    //    "Coimbatore, Tamil Nadu"
    //
    // 2. Object:
    //    {
    //       name,
    //       latitude,
    //       longitude
    //    }
    // ------------------------------------------------------

    const isObjectLocation =
        location &&
        typeof location === "object";

    const locationName = isObjectLocation
        ? (
            location.name ||
            location.displayName ||
            "Selected Location"
        )
        : (
            location ||
            "Coimbatore, Tamil Nadu"
        );

    const latitude = isObjectLocation
        ? location.latitude
        : undefined;

    const longitude = isObjectLocation
        ? location.longitude
        : undefined;


    const {
        weather,
        loading,
        error
    } = useWeather(
        latitude,
        longitude,
        locationName
    );


    return (
        <div className="data-page">

            {/* LOCATION SELECTOR */}

            <LocationMap toolbar />


            {/* PAGE HEADER */}

            <div className="page-heading">

                <div>

                    <span className="dashboard-eyebrow">
                        WEATHER MONITORING
                    </span>

                    <h1>
                        Current Weather
                    </h1>

                    <p>
                        Live weather conditions for your selected location.
                    </p>

                </div>

            </div>


            {/* LOADING */}

            {loading && (

                <div className="weather-loading">

                    <RefreshCw
                        size={22}
                        className="loading-icon"
                    />

                    <span>
                        Loading live weather data...
                    </span>

                </div>

            )}


            {/* ERROR */}

            {error && !loading && (

                <div className="weather-error">

                    <strong>
                        Unable to load weather
                    </strong>

                    <p>
                        {error}
                    </p>

                </div>

            )}


            {/* WEATHER DATA */}

            {!loading && !error && weather && (

                <>

                    {/* LOCATION CARD */}

                    <div className="weather-location-card">

                        <div>

                            <span className="dashboard-eyebrow">
                                CURRENT LOCATION
                            </span>

                            <h2>
                                {weather.location ||
                                    locationName}
                            </h2>

                        </div>

                        <CloudSun size={42} />

                    </div>


                    {/* MAIN WEATHER CARD */}

                    {weather.source === "Open-Meteo" && <p>Weather supplied by <a href="https://open-meteo.com/">Open-Meteo</a>.</p>}
                    {weather.source === "MET Norway" && <p>Hourly forecast from <a href="https://www.met.no/en">MET Norway</a> (CC BY 4.0) · {new Date(weather.validAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST. Rainfall covers the next hour.</p>}
                    <div className="weather-main-card">

                        {/* TEMPERATURE */}

                        <div className="temperature-section">

                            <Thermometer size={28} />

                            <div>

                                <span>
                                    Temperature
                                </span>

                                <strong>
                                    {formatTemperature(weather.temperature, unit)}
                                </strong>

                            </div>

                        </div>


                        {/* CONDITION */}

                        <div className="condition-section">

                            <CloudSun size={34} />

                            <div>

                                <span>
                                    Condition
                                </span>

                                <strong>
                                    {weather.condition ||
                                        "Unknown"}
                                </strong>

                            </div>

                        </div>

                    </div>


                    {/* WEATHER METRICS */}

                    <div className="weather-grid">

                        {/* HUMIDITY */}

                        <div className="weather-card">

                            <div className="weather-card-icon">

                                <Droplets size={25} />

                            </div>

                            <div>

                                <span>
                                    Humidity
                                </span>

                                <strong>
                                    {weather.humidity}%
                                </strong>

                            </div>

                        </div>


                        {/* WIND */}

                        <div className="weather-card">

                            <div className="weather-card-icon">

                                <Wind size={25} />

                            </div>

                            <div>

                                <span>
                                    Wind Speed
                                </span>

                                <strong>
                                    {weather.windSpeed} km/h
                                </strong>

                            </div>

                        </div>


                        {/* RAINFALL */}

                        <div className="weather-card">

                            <div className="weather-card-icon">

                                <CloudRain size={25} />

                            </div>

                            <div>

                                <span>
                                    Rainfall
                                </span>

                                <strong>
                                    {weather.rainfall == null ? "Unavailable" : weather.rainfall + " mm"}
                                </strong>

                            </div>

                        </div>


                        {/* FEELS LIKE */}

                        <div className="weather-card">

                            <div className="weather-card-icon">

                                <Thermometer size={25} />

                            </div>

                            <div>

                                <span>
                                    Feels Like
                                </span>

                                <strong>
                                    {formatTemperature(weather.feelsLike, unit)}
                                </strong>

                            </div>

                        </div>

                    </div>


                    {/* WEATHER SUMMARY */}

                    <div className="weather-summary">

                        <div className="summary-header">

                            <Eye size={22} />

                            <h3>
                                Weather Summary
                            </h3>

                        </div>

                        <p>

                            Current conditions in{" "}

                            <strong>
                                {weather.location ||
                                    locationName}
                            </strong>{" "}

                            show a temperature of{" "}

                            <strong>
                                {formatTemperature(weather.temperature, unit)}
                            </strong>

                            , humidity of{" "}

                            <strong>
                                {weather.humidity}%
                            </strong>

                            , and rainfall of{" "}

                            <strong>
                                {weather.rainfall == null ? "Unavailable" : weather.rainfall + " mm"}
                            </strong>.

                        </p>

                    </div>

                </>

            )}

        </div>
    );
}

export default Weather;