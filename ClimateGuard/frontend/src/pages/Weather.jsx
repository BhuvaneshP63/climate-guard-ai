import {Translated} from "../services/language";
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
    //    "Selected location"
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
            "Selected location"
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
                        <Translated>WEATHER MONITORING</Translated>
                    </span>

                    <h1>
                        <Translated>Current Weather</Translated>
                    </h1>

                    <p>
                        <Translated>Live weather conditions for your selected location.</Translated>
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
                        <Translated>Loading live weather data...</Translated>
                    </span>

                </div>

            )}


            {/* ERROR */}

            {error && !loading && (

                <div className="weather-error">

                    <strong>
                        <Translated>Unable to load weather</Translated>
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
                                <Translated>CURRENT LOCATION</Translated>
                            </span>

                            <h2>
                                {weather.location ||
                                    locationName}
                            </h2>

                        </div>

                        <CloudSun size={42} />

                    </div>


                    {/* MAIN WEATHER CARD */}

                    {weather.source === "Open-Meteo" && <p><Translated>Weather supplied by</Translated> <a href="https://open-meteo.com/">Open-Meteo</a>.</p>}
                    {weather.source === "MET Norway" && <p><Translated>Hourly forecast from</Translated> <a href="https://www.met.no/en">MET Norway</a> (CC BY 4.0) · {new Date(weather.validAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} <Translated>IST. Rainfall covers the next hour.</Translated></p>}
                    <div className="weather-main-card">

                        {/* TEMPERATURE */}

                        <div className="temperature-section">

                            <Thermometer size={28} />

                            <div>

                                <span>
                                    <Translated>Temperature</Translated>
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
                                    <Translated>Condition</Translated>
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
                                    <Translated>Humidity</Translated>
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
                                    <Translated>Wind Speed</Translated>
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
                                    <Translated>Rainfall</Translated>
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
                                    <Translated>Feels Like</Translated>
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
                                <Translated>Weather Summary</Translated>
                            </h3>

                        </div>

                        <p>

                            <Translated>Current conditions in</Translated>{" "}

                            <strong>
                                {weather.location ||
                                    locationName}
                            </strong>{" "}

                            <Translated>show a temperature of</Translated>{" "}

                            <strong>
                                {formatTemperature(weather.temperature, unit)}
                            </strong>

                            <Translated>, humidity of</Translated>{" "}

                            <strong>
                                {weather.humidity}%
                            </strong>

                            <Translated>, and rainfall of</Translated>{" "}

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