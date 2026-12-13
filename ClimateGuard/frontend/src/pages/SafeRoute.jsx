import districtSources from "../services/districtSources.json";
import {Translated} from "../services/language";
import {useLanguage} from "../services/language";
import TripForecast from "../components/TripForecast";
import { recordJourney } from "../services/routeHistory";
import {sharedJourney} from "../services/sharedJourney";
import JourneyLibrary from "../components/JourneyLibrary";
import { watchFreshLocation, maxStartAccuracy, coarseLocationMessage } from "../services/deviceAccuracy";
import { readPreferences } from "../services/preferences";
import MapExtras, { GooglePanel } from "../components/MapExtras";
import LocationMap from "../components/LocationMap";
import VoiceGuidance from "../components/VoiceGuidance";
import {TravelTools} from "../components/TravelTools";
import { compareHealth } from "./routeComparison";
import { useRef } from 'react';
import TerrainScene from '../components/TerrainScene'

import { useLocationContext } from "../context/LocationContext";
import "./TravelModes.css";
import RoutePlaceInput from "../components/RoutePlaceInput";
import {
    useEffect,
    useMemo,
    useState
} from "react";

import {
    MapContainer,
    TileLayer,
    Polyline,
    GeoJSON,
    Circle,
    CircleMarker,
    Popup,
    useMap
} from "react-leaflet";

import {
    Navigation,
    MapPin,
    Search,
    AlertTriangle,
    Route as RouteIcon,
    LoaderCircle
} from "lucide-react";

import "leaflet/dist/leaflet.css";

import { getSafeRoute } from "../services/routeApi";


// ============================================================
// DEFAULT MAP CENTER
// ============================================================

const DEFAULT_CENTER = [
    11.0168,
    76.9558
];


// ============================================================
// GEOJSON -> LEAFLET
//
// Backend:
// [longitude, latitude]
//
// Leaflet:
// [latitude, longitude]
// ============================================================

function convertCoordinates(
    coordinates = []
) {

    if (!Array.isArray(coordinates)) {
        return [];
    }

    return coordinates
        .filter(
            (point) =>
                Array.isArray(point) &&
                point.length >= 2 &&
                Number.isFinite(
                    Number(point[0])
                ) &&
                Number.isFinite(
                    Number(point[1])
                )
        )
        .map(
            ([longitude, latitude]) => [
                Number(latitude),
                Number(longitude)
            ]
        );
}


// ============================================================
// MAP FIT COMPONENT
// ============================================================

function FitRoute({
    points
}) {

    const map = useMap();


    useEffect(() => {

        if (
            !Array.isArray(points) ||
            points.length < 2
        ) {

            return;
        }


        map.fitBounds(
            points,
            {
                padding: [
                    50,
                    50
                ],
                maxZoom: 14
            }
        );

    }, [
        points,
        map
    ]);


    return null;
}


// ============================================================
// RISK COLOR
// ============================================================

function getRiskColor(
    level
) {

    const value =
        String(
            level || ""
        ).toLowerCase();


    if (
        value.includes("critical") ||
        value.includes("high")
    ) {

        return "#ef4444";
    }


    if (
        value.includes("moderate") ||
        value.includes("medium")
    ) {

        return "#f59e0b";
    }


    if (
        value.includes("low")
    ) {

        return "#22c55e";
    }


    return "#22c55e";
}


// ============================================================
// SAFE ROUTE PAGE
// ============================================================

export default function SafeRoute() {
  const {t,language}=useLanguage();

    // --------------------------------------------------------
    const { location, setDeviceLocation } = useLocationContext();
    const liveFix = useRef(null);
    const defaultStart = useMemo(() => location !== liveFix.current && !readPreferences().location && Number.isFinite(location?.accuracy)
        ? null : location, [location]);
    const [shared] = useState(sharedJourney);
    const params = new URLSearchParams(window.location.search);
    const [startPlace, setStartPlace] = useState(shared ? shared.start.place : params.get("start") ? null : defaultStart);
    const [stops, setStops] = useState(() => shared?.stops.map((stop,i) => ({...stop,id:i+1})) || []);
    const stopId = useRef(stops.length);
    const [mapView,setMapView] = useState((window.climateGuardMapsKey || import.meta.env.VITE_GOOGLE_MAPS_API_KEY) ? "Google road map" : "Road map");
    const [bikePreferences, setBikePreferences] = useState({});
    const [mode, setMode] = useState(shared?.mode || "car");
    const [navPosition, setNavPosition] = useState(null);
    const [area,setArea] = useState(null);
    const [tracking, setTracking] = useState(false);
    const [pickingDestination, setPickingDestination] = useState(false);
    const [pickingStart, setPickingStart] = useState(false);
    const [gpsMessage, setGpsMessage] = useState("");
    const requestId = useRef(0);
    const lastRequest = useRef(null);
    const onFix = useRef(null);
    function resetPlan() {
        requestId.current++;
        lastRequest.current = null;
        setLoading(false);
        setRouteData(null);
        setSelectedRoute(null);
        setError("");
    }
    useEffect(() => {
        if (!tracking) return;
        let active = true;
        const geo = navigator.geolocation;
        let bestAccuracy = Infinity, acceptedAt = 0;
        let latest = 0, coarseWarning = "";
        const deadline = setTimeout(() => {
            if (!active || acceptedAt || coarseWarning) return;
            setTracking(false);
            setGpsMessage("No position received. Enable device Location Services and allow location for this site, then retry or pin your start.");
        }, 25000);
        const stop = watchFreshLocation(geo, ({coords,timestamp}) => {
            if (timestamp < latest || Date.now() - timestamp > 30000) return;
            if (!active || !Number.isFinite(coords.accuracy)) return;
            if (coords.accuracy > Math.max(20, bestAccuracy * 1.5) && Date.now() - acceptedAt < 30000) return;
            if (coords.accuracy > maxStartAccuracy) {
                if (!acceptedAt) setArea(previous => previous && previous.accuracy <= coords.accuracy ? previous :
                    {name:"Approximate area", latitude:coords.latitude, longitude:coords.longitude, accuracy:coords.accuracy});
                coarseWarning = coarseLocationMessage(coords.accuracy) +
                    (acceptedAt ? " Keeping the last usable position." : " Waiting for a better reading.");
                setGpsMessage(coarseWarning);
                return;
            }
            coarseWarning = "";
            latest = timestamp;
            bestAccuracy = coords.accuracy;
            if (!acceptedAt) {
                document.getElementById("journey-map")?.scrollIntoView({block:"start"});
            }
            acceptedAt = Date.now();
            setArea(null);
            onFix.current(coords);
        }, error => {
            if (!active) return;
            setGpsMessage(error.code === 1 ? "Allow Location in this site’s browser permissions, then retry or pin your start." : "Device location unavailable. Check device location settings, retry, or pin your start.");
            if (error.code === 1) setTracking(false);
            else setGpsMessage(coarseWarning || (error.code === 2
                ? "Your device reports location unavailable. Check device Location Services and browser permission."
                : "Location request timed out. Trying another device reading."));
        });
        return () => { active = false; clearTimeout(deadline); stop(); };
    }, [tracking]);
    const previousDefault = useRef(defaultStart);
    useEffect(() => {
        if (previousDefault.current === defaultStart) return;
        previousDefault.current = defaultStart;
        if (defaultStart && defaultStart === liveFix.current) return;
        setGpsMessage("");
        setTracking(false); resetPlan();
        setStart((defaultStart?.name || ""));
        setStartPlace(defaultStart);
        setRouteData(null); setSelectedRoute(null); setError("");
    }, [defaultStart]);
    const [destinationPlace, setDestinationPlace] = useState(shared?.destination.place || null);

    // SEARCH INPUTS
    // --------------------------------------------------------

    const [
        start,
        setStart
    ] = useState(shared?.start.name || params.get("start") || (defaultStart?.name || ""));


    const [
        destination,
        setDestination
    ] = useState(shared?.destination.name || params.get("destination") || "");


    // --------------------------------------------------------
    // ROUTE STATE
    // --------------------------------------------------------

    const [
        routeData,
        setRouteData
    ] = useState(null);


    const [
        selectedRoute,
        setSelectedRoute
    ] = useState(null);


    const [
        loading,
        setLoading
    ] = useState(false);


    const [
        error,
        setError
    ] = useState("");


    // ========================================================
    // CALCULATE ROUTE
    // ========================================================

    useEffect(() => {
        onFix.current = coords => {
            const place = { name: "My location", latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy };
            liveFix.current = { ...place, name: "My location · " + place.latitude.toFixed(6) + ", " + place.longitude.toFixed(6) };
            setDeviceLocation(liveFix.current);
            setGpsMessage(coords.accuracy > 30 ? "Approximate location. Waiting for a better reading. Enable precise location or pin your start." : "Device estimate updated.");
            setStart(place.name);
            setStartPlace(place);
            const last = lastRequest.current;
            if (!last) return;
            const meters = last.place ? 111320 * Math.hypot(place.latitude - last.place.latitude,
                (place.longitude - last.place.longitude) * Math.cos(place.latitude * Math.PI / 180)) : Infinity;
            if (meters >= Math.max(40, place.accuracy) && (!last.gps || (!loading && Date.now() - last.time >= 10000))) {
                handleCalculateRoute(null, place, mode);
            }
        };
    });
    async function handleCalculateRoute(event, origin = startPlace, travelMode = mode, visited = null) {

        event?.preventDefault();
        if (stops.some(stop => !stop.place)) {
            setError("Choose a suggested place for each stop or remove the unused stop.");
            return;
        }
        const id = ++requestId.current;


        setError("");

        if (event || travelMode !== mode) { setRouteData(null); setSelectedRoute(null); }


        const cleanStart =
            (origin?.name || start).trim();


        const cleanDestination =
            destination.trim();


        // ----------------------------------------------------
        // VALIDATION
        // ----------------------------------------------------

        if (!cleanStart) {

            setError(
                "Please enter a starting location."
            );

            return;
        }


        if (!cleanDestination) {

            setError(
                "Please enter a destination."
            );

            return;
        }


        if (
            cleanStart.toLowerCase() ===
            cleanDestination.toLowerCase()
        ) {

            setError(
                "Starting location and destination must be different."
            );

            return;
        }


        // ----------------------------------------------------
        // API CALL
        // ----------------------------------------------------

        try {

            setLoading(true);
            lastRequest.current = {place: origin, time: Date.now(), gps: Number.isFinite(origin?.accuracy)};


            console.log(
                "Calculating route:",
                {
                    start: cleanStart,
                    destination: cleanDestination
                }
            );


            const data =
                await getSafeRoute(
                    cleanStart,
                    cleanDestination, origin, destinationPlace, travelMode, stops.slice(visited??0).map(stop => stop.place), bikePreferences
                );


            console.log(
                "Safe Route API response:",
                data
            );


            if (
                !data?.safestRoute
            ) {

                throw new Error(
                    "No safe route was returned by the server."
                );
            }


            if (id !== requestId.current) return;
            if(visited!==null){
                setStartPlace(origin);setStart(origin.name);
                if(visited) setStops(stops.slice(visited));
                setGpsMessage(t("Route updated from your current position."));
            }
            if (event) recordJourney(cleanStart, cleanDestination, travelMode);
            setRouteData(data);

            setSelectedRoute(
                data.safestRoute
            );

        } catch (err) {
            if (id !== requestId.current) return;
            console.error(
                "Safe route error:",
                err
            );


            setError(
                /502|503|504|failed to fetch|networkerror/i.test(err?.message || "")
                    ? "The route service is unavailable. Keep your locations and try Show Route again."
                    : err?.message ||
                "Unable to calculate safe route."
            );


        } finally {
            if (id === requestId.current) { setLoading(false); if(visited!==null) setGpsMessage(""); }
        }
    }


    // ========================================================
    // ALL ROUTES
    // ========================================================

    const routes =
        useMemo(() => {

            if (
                !routeData
            ) {

                return [];
            }


            if (
                Array.isArray(
                    routeData.allRoutes
                ) &&
                routeData.allRoutes.length
            ) {

                return routeData.allRoutes;
            }


            if (
                routeData.safestRoute
            ) {

                return [
                    routeData.safestRoute
                ];
            }


            return [];

        }, [
            routeData
        ]);


    // ========================================================
    // SELECTED ROUTE COORDINATES
    // ========================================================

    const approximate = !startPlace && area && (tracking || pickingStart) ? area : null;
    const estimate = approximate || startPlace;
    const devicePosition = useMemo(() => navPosition || (Number.isFinite(estimate?.accuracy)
        ? {point:[estimate.latitude,estimate.longitude],accuracy:estimate.accuracy} : null),
        [navPosition,estimate]);
    const pin = (pickingStart || (approximate && !pickingDestination)) ? "Pinned start" : pickingDestination ? "Pinned destination" : null;
    useEffect(() => {
        if (pin) document.getElementById("journey-map")?.scrollIntoView({block:"center"});
    }, [pin]);
    function choosePoint(place) {
        resetPlan();
        if (pin === "Pinned start") {
            setTracking(false); setArea(null);
            liveFix.current = place; setDeviceLocation(place);
            setGpsMessage(""); setStart(place.name); setStartPlace(place); setPickingStart(false);
        } else {
            setDestination(place.name); setDestinationPlace(place); setPickingDestination(false);
        }
    }
    const previewPath = useMemo(() => [estimate, destinationPlace].filter(Boolean)
        .map(place => [place.longitude, place.latitude]), [estimate, destinationPlace]);

    const selectedCoordinates =
        useMemo(() => {

            return convertCoordinates(
                selectedRoute
                    ?.geometry
                    ?.coordinates || []
            );

        }, [
            selectedRoute
        ]);


    // ========================================================
    // MAP CENTER
    // ========================================================

    const mapCenter =
        selectedCoordinates.length > 0
            ? selectedCoordinates[
                Math.floor(
                    selectedCoordinates.length / 2
                )
            ]
            : DEFAULT_CENTER;


    // ========================================================
    // START POINT
    // ========================================================

    const startPoint =
        selectedCoordinates.length > 0
            ? selectedCoordinates[0]
            : null;


    // ========================================================
    // DESTINATION POINT
    // ========================================================

    const destinationPoint =
        selectedCoordinates.length > 1
            ? selectedCoordinates[
                selectedCoordinates.length - 1
            ]
            : null;


    // ========================================================
    // RENDER
    // ========================================================

    return (

        <div
            className="data-page safe-route-page"
            style={{
                width: "100%"
            }}
        >

            {/* =================================================
                HEADER
            ================================================= */}

            <header className="route-hero">
                <div><h1>{t("Plan your route")}</h1>
                    <p><Translated>Compare travel time, official advisories and weather along each route.</Translated></p>
                </div>
                <TerrainScene />
            </header>

            <section
                className="dashboard-card"
                style={{
                    marginBottom: "20px"
                }}
            >

                <div
                    style={{
                        display: "flex",
                        justifyContent:
                            "space-between",
                        alignItems: "center",
                        gap: "20px",
                        marginBottom: "20px"
                    }}
                >

                    <div>

                        <span className="card-label">
                            <Translated>ROUTE PLANNER</Translated>
                        </span>


                        <h2
                            style={{
                                marginTop: "6px"
                            }}
                        >
                            {t("Where are you going?")}
                        </h2>

                    </div>


                    <Navigation
                        size={28}
                    />

                </div>


                <div role="group" aria-label="Travel mode" className="travel-modes">
                    {[["car","Car"],["motorcycle","Bike"],["bicycle","Cycle"],["pedestrian","Walk"]].map(([value,label]) =>
                        <button type="button" key={value} aria-pressed={value === mode} onClick={() => {
                            if (value === mode) return;
                            setMode(value);
                            if (start.trim() && destination.trim()) handleCalculateRoute(null, startPlace, value);
                        }}>{t(label)}</button>)}
                </div>
                {mode === "motorcycle" && <fieldset><legend><Translated>Motorcycle preferences</Translated></legend>
                  {[["use_highways","Prefer fewer highways"],["use_tolls","Prefer fewer toll roads"]].map(([key,label]) =>
                    <label key={key}><input type="checkbox" checked={Boolean(bikePreferences[key])}
                      onChange={event => { setBikePreferences({...bikePreferences,[key]:event.target.checked}); resetPlan(); }}/> {t(label)} </label>)}
                </fieldset>}
                <form
                    onSubmit={
                        handleCalculateRoute
                    }
                    className="route-fields"
                >

                    {/* START */}

                    <div>

                        <label
                            style={{
                                display: "block",
                                marginBottom: "8px"
                            }}
                        >
                            {t("Starting Location")}
                        </label>


                        <div
                            style={{
                                position:
                                    "relative"
                            }}
                        >

                            <MapPin
                                size={18}
                                style={{
                                    position:
                                        "absolute",
                                    left: "14px",
                                    top: "50%",
                                    transform:
                                        "translateY(-50%)"
                                }}
                            />


                            <RoutePlaceInput label="Starting location" value={start}
                                onChange={(name, place) => { setTracking(false); setGpsMessage(""); resetPlan(); setStart(name); setStartPlace(place); setSelectedRoute(null); setRouteData(null); setError('') } } />

                        </div>
                        <div className="device-location"><button type="button" aria-pressed={tracking} onClick={() => {
                            if (!tracking && !navigator.geolocation) {
                                setGpsMessage("Location unavailable. Enter a starting place.");
                                return;
                            }
                            setGpsMessage(tracking ? "" : "Waiting for a location fix.");
                            setPickingStart(false); setPickingDestination(false);
                            if (!tracking) {
                                setArea(null);
                                if (["Street View","Place reviews","Public transit"].includes(mapView)) setMapView("Google road map");
                                resetPlan();
                                setStart("");
                                setStartPlace(null);
                            }
                            setTracking(!tracking);
                        }}>{tracking ? t("Stop live location") : t("Use my current location")}</button>
                        <small role="status"><Translated>{gpsMessage}</Translated></small></div>{Number.isFinite(startPlace?.accuracy) && <small className="gps-accuracy"><Translated>Device accuracy: ±</Translated>{Math.ceil(startPlace.accuracy)} m</small>}
                        <button type="button" className="pin-start" aria-expanded={pickingStart} onClick={() => {
                            setPickingDestination(false); setPickingStart(!pickingStart);
                            if (!pickingStart) setTracking(false);
                        }}><MapPin size={16} aria-hidden="true" />{pickingStart ? t("Cancel pin selection") : t("Pin my starting point")}</button>


                    </div>


                    {/* DESTINATION */}

                    <div>

                        <label
                            style={{
                                display: "block",
                                marginBottom: "8px"
                            }}
                        >
                            {t("Destination")}
                        </label>


                        <div
                            style={{
                                position:
                                    "relative"
                            }}
                        >

                            <Navigation
                                size={18}
                                style={{
                                    position:
                                        "absolute",
                                    left: "14px",
                                    top: "50%",
                                    transform:
                                        "translateY(-50%)"
                                }}
                            />


                            <RoutePlaceInput label="Destination" value={destination}
                                onChange={(name, place) => { resetPlan(); setDestination(name); setDestinationPlace(place); setSelectedRoute(null); setRouteData(null); setError('') } } />

                        </div>

                        <button type="button" className="pin-start" aria-expanded={pickingDestination} onClick={() => {
                            setPickingStart(false); setPickingDestination(!pickingDestination);
                        }}><MapPin size={16} aria-hidden="true" />{pickingDestination ? t("Cancel pin selection") : t("Pin destination")}</button>
                    </div>


                    {/* BUTTON */}

                    <button
                        type="submit"
                        disabled={loading || (tracking && !startPlace)}
                        style={{
                            height: "48px",
                            padding:
                                "0 22px",
                            border: "none",
                            borderRadius:
                                "12px",
                            cursor:
                                loading
                                    ? "not-allowed"
                                    : "pointer",
                            display:
                                "flex",
                            alignItems:
                                "center",
                            justifyContent:
                                "center",
                            gap: "8px",
                            fontWeight:
                                700,
                            opacity:
                                loading
                                    ? 0.7
                                    : 1
                        }}
                    >

                        {loading ? (

                            <>

                                <LoaderCircle
                                    size={18}
                                    className="loading-icon"
                                />

                                <Translated>Calculating...</Translated>

                            </>

                        ) : (

                            <>

                                <Search
                                    size={18}
                                />

                                {t("Show Route")}

                            </>

                        )}

                    </button>

                    <div className="waypoint-tools">
                        {stops.map((stop,i) => <div className="waypoint-row" key={stop.id}>
                            <label><Translated>Stop</Translated> {i+1}</label>
                            <RoutePlaceInput label={`Stop ${i+1}`} value={stop.name} onChange={(name,place) => {
                                resetPlan(); setStops(rows => rows.map(r => r.id === stop.id ? {...r,name,place} : r));
                            }}/>
                            <button type="button" onClick={() => {resetPlan();setStops(rows => rows.filter(r=>r.id!==stop.id));}}><Translated>Remove stop</Translated> {i+1}</button>
                        </div>)}
                        <button type="button" disabled={stops.length >= 8} onClick={() => {
                            const row = {id:++stopId.current,name:"",place:null};
                            resetPlan();setStops(rows=>[...rows,row]);
                        }}>{t("Add stop")}</button>
                        <button type="button" onClick={() => {
                            resetPlan();setTracking(false);setGpsMessage("");setPickingStart(false);setPickingDestination(false);
                            setStart(destination);setStartPlace(destinationPlace);setDestination(start);setDestinationPlace(startPlace);
                            setStops(rows=>[...rows].reverse());
                        }}>{t("Reverse journey")}</button>
                    </div>
                </form>
                  <TravelTools/>
                  <JourneyLibrary route={selectedRoute} journey={{mode, start: {name:start, place:startPlace && {latitude:startPlace.latitude,longitude:startPlace.longitude}},
                    destination:{name:destination,place:destinationPlace && {latitude:destinationPlace.latitude,longitude:destinationPlace.longitude}},
                    stops:stops.map(s => ({name:s.name,place:s.place && {latitude:s.place.latitude,longitude:s.place.longitude}}))}}/>

                {error && <div className="route-feedback" role="alert">
                    <AlertTriangle size={18} aria-hidden="true" /><span>{t(error)}</span>
                </div>}


            </section>


            {/* =================================================
                MAP + SUMMARY
            ================================================= */}

                <section className="route-results"
                    style={{
                        display: "grid",
                        gap: "20px",
                        width: "100%"
                    }}
                >

                    {selectedRoute && <section className="trip-summary dashboard-card" aria-label="Selected route trip summary">
                        <dl>{[
                            ["Distance", selectedRoute.distanceKm + " km"],
                            ["Estimated time", Math.round(selectedRoute.durationMinutes) + " min"],
                            ["Climate risk", selectedRoute.riskLevel || "Unknown"],
                            ["Flood risk", selectedRoute.floodRisk || "Unknown"],
                            ["Heat risk", selectedRoute.heatRisk || "Unknown"],
                            ["Heat and flood score", Number.isFinite(selectedRoute.climateScore) ? Math.round(selectedRoute.climateScore) + " / 100" : "Unavailable"],
                            ["Three-day forecast coverage", Number.isInteger(selectedRoute.sampledCheckpoints) ? language==="ta" ? selectedRoute.sampledCheckpoints+" இடங்களில் "+selectedRoute.assessedCheckpoints : selectedRoute.assessedCheckpoints + " of " + selectedRoute.sampledCheckpoints + " checkpoints" : "Unknown"],
                        ].map(([label,value]) => <div key={label}><dt><Translated>{label}</Translated></dt><dd>{t(value)}</dd></div>)}</dl>
                        <VoiceGuidance route={selectedRoute} onPosition={setNavPosition} stops={stops}
                          onStart={()=>setTracking(false)}
                          onDeviation={(coords,visited)=>{
                            if(loading) return;
                            setGpsMessage(t("Looking for a new route…"));
                            handleCalculateRoute(null,{name:"My location",latitude:coords.latitude,
                              longitude:coords.longitude,accuracy:coords.accuracy},mode,visited);
                          }}/>
                        <TripForecast route={selectedRoute} mode={mode} stops={stops}/>
                    </section>}
                    {/* =================================================
                        MAP
                    ================================================= */}

                    <div
                        className="dashboard-card"
                        style={{
                            gridColumn: selectedRoute ? undefined : "1 / -1",
                            padding: "12px",
                            minWidth: 0
                        }}
                    >

                        <div
                            style={{
                                display: "flex",
                                justifyContent:
                                    "space-between",
                                alignItems:
                                    "center",
                                padding:
                                    "8px 10px 14px"
                            }}
                        >

                            <div>

                                <span className="card-label">
                                    <Translated>ROAD MAP</Translated>
                                </span>


                                <h2
                                    style={{
                                        marginTop:
                                            "5px"
                                    }}
                                >
                                    {[start,destination].filter(Boolean).join(" → ") || "Choose your journey"}
                                </h2>

                            </div>


                            <span
                                style={{
                                    display:
                                        "flex",
                                    alignItems:
                                        "center",
                                    gap: "6px",
                                    fontSize:
                                        "13px"
                                }}
                            >

                                <span
                                    style={{
                                        width:
                                            "8px",
                                        height:
                                            "8px",
                                        borderRadius:
                                            "50%",
                                        background:
                                            "#22c55e"
                                    }}
                                />

                                <Translated>ROUTE</Translated>

                            </span>

                        </div>


                        <div
                            style={{
                                width: "100%",
                                height: "auto",
                                overflow:
                                    "hidden",
                                borderRadius:
                                    "14px"
                            }}
                        >

                            <div id="journey-map">
                              <MapExtras routes={routes} mode={mode} stops={stops} route={selectedRoute} view={mapView} setView={setMapView} previewPath={previewPath}/>
                              {pin && <p role="status">{approximate && t(gpsMessage)} <Translated>Zoom in and tap the map to set your</Translated> {pin === "Pinned start" ? t("Starting Location") : t("Destination")}. <button className="pin-start" onClick={() => { if (approximate) { setTracking(false); setArea(null); setGpsMessage(""); } setPickingStart(false); setPickingDestination(false); }}><Translated>Cancel</Translated></button></p>}
                            </div>
                            {mapView !== "Road map" ?
                              <GooglePanel view={mapView} path={selectedRoute?.geometry.coordinates || previewPath}
                                route={selectedRoute} name={destination} navPosition={devicePosition} navigating={Boolean(navPosition)}
                                destinationOnly={!estimate && !!destinationPlace} pin={pin} onPin={choosePoint} /> :
                              !selectedRoute || pin ?
                              <LocationMap showSearch={false} pinLabel={pin} onPin={pin ? choosePoint : undefined}
                                place={(pickingDestination && destinationPlace) || estimate || destinationPlace}
                                destination={pin || !estimate ? undefined : destinationPlace} /> : <MapContainer
                                center={
                                    mapCenter
                                }
                                zoom={7}
                                scrollWheelZoom={
                                    true
                                }
                                style={{
                                    width:
                                        "100%",
                                    height:
                                        "560px"
                                }}
                            >

                                {selectedRoute?.healthAlerts?.filter(a => a.kind === "containment" && a.geometry).map(a =>
                                    <GeoJSON key={JSON.stringify(a)} data={a.geometry}
                                        style={{color: "#bb2547", weight: 2, dashArray: "6 4", fillOpacity: 0.18}}>
                                        <Popup><strong>{a.title}</strong><br />{a.from} <Translated>to</Translated> {a.through}</Popup>
                                    </GeoJSON>)}

                                <TileLayer
                                    attribution='&copy; OpenStreetMap contributors'
                                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                />


                                {/* FIT WHOLE ROAD ROUTE */}

                                <FitRoute
                                    points={
                                        selectedCoordinates
                                    }
                                />


                                {/* =================================================
                                    ROAD ROUTE
                                ================================================= */}

                                {selectedCoordinates.length > 1 && (

                                    <Polyline
                                        positions={
                                            selectedCoordinates
                                        }
                                        pathOptions={{
                                            color:
                                                getRiskColor(
                                                    selectedRoute.riskLevel
                                                ),
                                            weight:
                                                7,
                                            opacity:
                                                0.95,
                                            lineCap:
                                                "round",
                                            lineJoin:
                                                "round"
                                        }}
                                    />

                                )}


                                {/* =================================================
                                    START MARKER
                                ================================================= */}

                                {(selectedRoute.riskPoints ?? []).map((point, index) => (
                                    <CircleMarker key={index} center={[point.latitude, point.longitude]} radius={6}
                                        pathOptions={{ color: "#fff", weight: 2, fillColor: "#365ca1", fillOpacity: 1 }}>
                                        <Popup>
                                            <strong><Translated>Forecast checkpoint</Translated> {index + 1}</strong><br />
                                            <Translated>Heat:</Translated> {point.heatRisk} <Translated>· Flood:</Translated> {point.floodRisk}<br />
                                            <Translated>Forecast source:</Translated> {point.forecastSource || "Open-Meteo"}<br />
                                            <Translated>Peak</Translated> {point.temperatureMetric || "apparent temperature"}: {point.maxTemperature} °C<br />
                                            <Translated>Peak daily rain:</Translated> {point.maxRainfall} mm
                                        </Popup>
                                    </CircleMarker>
                                ))}
                                {startPoint && (

                                    <CircleMarker
                                        center={
                                            startPoint
                                        }
                                        radius={
                                            10
                                        }
                                        pathOptions={{
                                            color:
                                                "#ffffff",
                                            weight:
                                                3,
                                            fillColor:
                                                "#22c55e",
                                            fillOpacity:
                                                1
                                        }}
                                    >

                                        <Popup>

                                            <strong>
                                                <Translated>Starting Point</Translated>
                                            </strong>

                                            <br />

                                            {start}

                                        </Popup>

                                    </CircleMarker>

                                )}


                                {/* =================================================
                                    DESTINATION MARKER
                                ================================================= */}

                                {destinationPoint && (

                                    <CircleMarker
                                        center={
                                            destinationPoint
                                        }
                                        radius={
                                            10
                                        }
                                        pathOptions={{
                                            color:
                                                "#ffffff",
                                            weight:
                                                3,
                                            fillColor:
                                                "#ef4444",
                                            fillOpacity:
                                                1
                                        }}
                                    >

                                        <Popup>

                                            <strong>
                                                {t("Destination")}
                                            </strong>

                                            <br />

                                            {destination}

                                        </Popup>

                                    </CircleMarker>

                                )}

                                {devicePosition && <>
                                    <Circle center={devicePosition.point} radius={devicePosition.accuracy} interactive={false}
                                        pathOptions={{color:"#1778d4",weight:1,fillOpacity:0.10}} />
                                    <CircleMarker center={devicePosition.point} radius={8} pathOptions={{color:"white",fillColor:"#176bcc",fillOpacity:1}}>
                                        <Popup><Translated>Device estimate · ±</Translated>{Math.ceil(devicePosition.accuracy)} m</Popup>
                                    </CircleMarker>
                                </>}
                            </MapContainer>}

                            {selectedRoute && !["Public transit","Street View"].includes(mapView) && !pickingStart && !pickingDestination && <p className="route-legend">{language === "ta"
                                ? "பச்சை: பாதையின் தொடக்கம் · நீலம்: வானிலை கணிப்பு இடங்கள் · சிவப்பு: சேருமிடம்"
                                : "Green: mapped road start · Blue: forecast checkpoints · Red: destination"}</p>}

                        </div>

                    </div>


                    {/* =================================================
                        SUMMARY */}
                    {selectedRoute && (

                    <div
                        className="dashboard-card"
                        style={{
                            minWidth: 0,
                            padding:
                                "28px"
                        }}
                    >

                        <span className="card-label">
                            <Translated>SELECTED ROUTE</Translated>
                        </span>


                        <h2
                            style={{
                                marginTop:
                                    "8px"
                            }}
                        >
                            <Translated>Route</Translated> {selectedRoute.routeNumber} <Translated>overview</Translated>
                        </h2>


                        <p
                            style={{
                                opacity:
                                    0.75,
                                lineHeight:
                                    1.6
                            }}
                        >
                            {routeData?.recommendation ||
                                "Route calculated using current road and climate-risk information."}
                        </p>



                        <section className="pandemic-status" aria-label="Pandemic conditions">
                            <h3><Translated>Public-health alerts</Translated></h3>
                            {selectedRoute.districtsCrossed?.length > 0 && <p>
                                <strong>{language === "ta" ? "வழியில் உள்ள மாவட்டங்கள்" : "Districts along this route"}</strong>
                                {" · "}{selectedRoute.districtsCrossed.join(", ")}
                            </p>}
                            {selectedRoute.districtsCrossed?.length > 0 && <p>
                                {language === "ta" ? "உள்ளூர் அறிவிப்புகள் மற்றும் சாலை மாற்றங்களை மாவட்டத் தளங்களில் சரிபார்க்கவும்" : "Check district announcements for health orders and road updates"}
                                {selectedRoute.districtsCrossed.map(name=>{
                                    const url=districtSources[name.toLowerCase()];
                                    return url && <span key={name}> · <a href={url} target="_blank" rel="noopener noreferrer">{name} ↗</a></span>;
                                })}
                            </p>}
                            <p>{language === "ta"
                                ? "மாவட்ட எல்லைகள் தோராயமானவை. உள்ளூர் சுகாதார அறிவிப்புகளும் சாலை மூடல் தகவல்களும் முழுமையாகக் கிடைக்காமல் இருக்கலாம்."
                                : "District boundaries are approximate. Local health orders and road closures may be missing."}</p>
                            <p><strong><Translated>{selectedRoute.healthAlerts?.some(a => a.kind !== "historical")
                                ? "Matching public-health notice on this journey"
                                : routeData.liveHealth?.status === "checked" ? "No matching current advisory in the checked records"
                                : "Current advisory coverage unknown"}</Translated></strong></p>
                            <details><summary><Translated>Sources and update times</Translated></summary>
                                <p><Translated>NDMA feed:</Translated> <Translated>{routeData.liveHealth?.status || "unavailable"}</Translated></p>
                                {routeData.liveHealth && <p><Translated>Last attempt:</Translated> {new Date(routeData.liveHealth.checkedAt).toLocaleString("en-IN", {timeZone:"Asia/Kolkata"})} IST · <a href={routeData.liveHealth.source}><Translated>Official feed</Translated></a></p>}
                                {routeData.liveHealth?.lastSuccessAt && <p><Translated>Last successful check:</Translated> {new Date(routeData.liveHealth.lastSuccessAt).toLocaleString("en-IN", {timeZone:"Asia/Kolkata"})} IST</p>}
                                {routeData.healthCheckedAt && <p><Translated>Imported records checked:</Translated> {new Date(routeData.healthCheckedAt).toLocaleString("en-IN", {timeZone:"Asia/Kolkata"})} IST</p>}
                            </details>
                            {routeData.liveHealth?.status === "partial" && <p role="status"><Translated>Some official notices could not be checked. Coverage is incomplete.</Translated></p>}
                            {routeData.liveHealth?.status === "cached" && <p><Translated>Cached advisories. Recent updates or cancellations could be missing.</Translated></p>}
                            {(selectedRoute.healthAlerts || []).map(alert => (
                                <article key={[alert.kind,alert.title,alert.district,alert.from].join("-")}>
                                    <strong><Translated>{alert.kind === "containment" ? "Route intersects an active containment zone" :
                                        alert.kind === "health" ? "Public-health advisory" : alert.kind === "district" ? "District advisory" : "Historical district report"}</Translated></strong>
                                    <p>{alert.district} · {alert.title}</p>
                                    <small>{alert.from} <Translated>to</Translated> {alert.through} · {alert.source ? <a href={alert.source} target="_blank" rel="noreferrer"><Translated>Official notice</Translated></a> : "Source unavailable"}</small>
                                </article>
                            ))}
                            {!selectedRoute.healthAlerts?.some(alert => alert.kind === "containment") &&
                                <p><Translated>Containment status unknown. Local orders may be missing, including in districts along the route.</Translated></p>}
                        </section>
                        <section className="flood-outlook" aria-label="Road bulletins">
                            <h3><Translated>Road bulletins</Translated></h3>
                            {selectedRoute.roadNotices?.length ? <>
                                <p><Translated>These notices cover the surrounding area. Check the source for affected roads and reopening times.</Translated></p>
                                {selectedRoute.roadNotices.map((notice,index) => <p key={notice.source + index}>
                                    <strong><Translated>{notice.scope === "area" ? "Area notice" : "District notice"}</Translated></strong> · {notice.district}<br/>
                                    {notice.roadMessage==="closure"&&<strong><Translated>Closure reported in bulletin</Translated> · </strong>}
                                    {notice.roadMessage==="reopening"&&<strong><Translated>Reopening reported in bulletin</Translated> · </strong>}
                                    <a href={notice.source} target="_blank" rel="noreferrer">{notice.title}</a><br/>
                                    <Translated>Issued</Translated> {notice.issuedAt} <Translated>· Valid through</Translated> {notice.expiresAt}
                                </p>)}
                            </> : <p><Translated>Road status unknown. No matching bulletin in available records.</Translated></p>}
                        </section>
                        <section className="flood-outlook" aria-label="Flood forecast">
                            <h3><Translated>Three-day flood outlook</Translated> <span>{t(selectedRoute.floodRisk || "Unknown")}</span></h3>
                            <dl>{[["Highest daily rainfall", "maxRainfall", "mm"], ["Peak river discharge", "riverDischarge", "m³/s"]].map(([label,key,unit]) => {
                                const readings = (selectedRoute.riskPoints || []).map(point => point[key]).filter(Number.isFinite);
                                return <div key={key}><dt><Translated>{label}</Translated></dt><dd>{readings.length ? Math.max(...readings) + " " + unit : "Unavailable"}</dd></div>;
                            })}</dl>
                            {(selectedRoute.floodNotices || []).map(notice => <p key={notice.source + notice.title + notice.district}>
                                <a href={notice.source} target="_blank" rel="noreferrer">{notice.title}</a> · {notice.district}<br/>
                                <Translated>Issued</Translated> {notice.issuedAt || notice.from} <Translated>· Valid through</Translated> {notice.expiresAt || notice.through}
                            </p>)}
                            {!selectedRoute.floodNotices?.length && <p><Translated>Local flood evidence: no matching official report available.</Translated></p>}
                            <small><Translated>Forecast across sampled checkpoints. Road flooding has not been verified.</Translated></small>
                        </section>

                    </div>

                )}
                </section>


            {/* =================================================
                ALTERNATIVE ROUTES
            ================================================= */}

            {routes.length > 1 && (

                <section
                    className="dashboard-card"
                    style={{
                        marginTop:
                            "20px"
                    }}
                >

                    <div
                        style={{
                            display:
                                "flex",
                            alignItems:
                                "center",
                            gap:
                                "10px",
                            marginBottom:
                                "18px"
                        }}
                    >

                        <RouteIcon
                            size={20}
                        />

                        <h2>
                            <Translated>Available Routes</Translated>
                        </h2>

                    </div>


                    <div style={{overflowX:"auto"}}>
                        <table className="journey-comparison">
                            <thead><tr>{["Route", "Travel time", "Listed containment zones", "District advisories", "Flood outlook"].map(label => <th key={label} scope="col">{t(label)}</th>)}</tr></thead>
                            <tbody>{routes.map(route => {
                                const districts = [...new Set((route.healthAlerts || []).filter(a => a.kind === "district").map(a => a.district))];
                                return <tr key={route.routeNumber}>
                                    <th scope="row"><button type="button" aria-pressed={selectedRoute?.routeNumber === route.routeNumber}
                                        onClick={() => setSelectedRoute(route)}><Translated>Route</Translated> {route.routeNumber}</button></th>
                                    <td>{Math.round(route.durationMinutes)} <Translated>min ·</Translated> {route.distanceKm} <Translated>km</Translated></td>
                                    <td>{compareHealth(route, routes, language)}</td>
                                    <td>{districts.length ? districts.join(", ") : t("None matched in checked records")}</td>
                                    <td>{t(route.floodRisk || "Unknown")}</td>
                                </tr>;
                            })}</tbody>
                        </table>
                    </div>
                </section>

            )}


            {/* =================================================
                INITIAL STATE
            ================================================= */}

            {!selectedRoute &&
                !loading &&
                !error && (

                    <section
                        className="dashboard-card"
                    >

                        <div
                            style={{
                                textAlign:
                                    "center",
                                padding:
                                    "50px 20px"
                            }}
                        >

                            <Navigation
                                size={42}
                            />


                            <h2>
                                <Translated>Plan your journey</Translated>
                            </h2>


                            <p>
                                Enter a starting location
                                and destination to display
                                the actual road route.
                            </p>

                        </div>

                    </section>

                )}

        </div>
    );
}
