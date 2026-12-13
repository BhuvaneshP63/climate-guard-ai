"""Forecast-based city assessment and driving-route comparison."""
from concurrent.futures import ThreadPoolExecutor
from math import isfinite
from datetime import datetime, timezone
from threading import Lock
from urllib.parse import urlparse

from flask import Flask, jsonify, request
import os
import json
import requests

from dashboard import dashboard, geocode_location
from live_health import refresh as refresh_live_health
from health_alerts import route_notices, read_snapshot
from districts import crossed
from places import place_directory
from community import community

app = Flask(__name__)
app.register_blueprint(community)
app.register_blueprint(dashboard)
app.register_blueprint(place_directory)
WEATHER = "https://api.open-meteo.com/v1/forecast"
FLOOD = "https://flood-api.open-meteo.com/v1/flood"
GEOCODE = "https://geocoding-api.open-meteo.com/v1/search"
ROUTER = "https://router.project-osrm.org/route/v1/driving"
LEVELS = ["LOW", "MODERATE", "HIGH", "CRITICAL"]
SCORES = [20, 50, 75, 100]


class AssessmentError(Exception):
    def __init__(self, message, status=502):
        super().__init__(message)
        self.status = status


@app.errorhandler(AssessmentError)
def handle_error(error):
    return jsonify(error=str(error)), error.status


provider_states = {}
provider_lock = Lock()


def record_status(url, ok):
    host = urlparse(url).hostname
    now = datetime.now(timezone.utc).isoformat()
    with provider_lock:
        previous = provider_states.get(host, {})
        provider_states[host] = dict(available=ok, checkedAt=now,
            lastSuccessAt=now if ok else previous.get("lastSuccessAt"))


@app.get("/api/providers")
def provider_information():
    live = refresh_live_health()
    with provider_lock:
        return jsonify(providers=provider_states, snapshotUpdated=read_snapshot().get("checkedAt"),
                       notices={k:live.get(k) for k in ("status","checkedAt","lastSuccessAt")})


@app.post("/api/journey-notices")
def journey_notices():
    request.max_content_length = 1000000
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise AssessmentError("Invalid journey", 400)
    line, names = body.get("line"), body.get("names")
    if not isinstance(line, list) or not 2 <= len(line) <= 20000 or not all(
            isinstance(p, list) and len(p) == 2 and all(type(n) in (int,float) for n in p)
            and -180 <= p[0] <= 180 and -90 <= p[1] <= 90 for p in line):
        raise AssessmentError("Invalid route geometry", 400)
    if not isinstance(names,list) or len(names)>10 or not all(isinstance(n,str) and len(n)<=200 for n in names):
        raise AssessmentError("Invalid route names", 400)
    snapshot = read_snapshot()
    live = refresh_live_health()
    matched = route_notices(line, names, snapshot={**snapshot, "notices":snapshot["notices"]+live["notices"]})
    return jsonify(notices=[n for n in matched if n["kind"] != "historical"],
                   status=live["status"], checkedAt=live["checkedAt"])


def fetch(url, params, timeout=10, headers=None):
    try:
        response = requests.get(url, params=params, timeout=timeout, headers=headers)
        response.raise_for_status()
        data = response.json()
        if isinstance(data, dict):
            record_status(url, True)
            return data
    except (requests.RequestException, ValueError) as error:
        record_status(url, False)
        raise AssessmentError("Forecast or routing provider unavailable") from error
    raise AssessmentError("Invalid provider response")


def place(parameter):
    name = request.args.get(parameter, "").strip()
    if not 1 <= len(name) <= 200:
        raise AssessmentError(f"Provide a {parameter} name of 1–200 characters", 400)
    return name


def geocode(name):
    matches = fetch(GEOCODE, {"name": name, "count": 1, "format": "json"}).get("results")
    if not matches:
        raise AssessmentError(f"Location not found: {name}", 404)
    return matches[0]["latitude"], matches[0]["longitude"]


def peak(data, key):
    daily = data.get("daily")
    values = daily.get(key) if isinstance(daily, dict) else None
    if isinstance(values, list):
        return max((v for v in values if type(v) in (float, int) and isfinite(v)), default=None)


def assess_risk_from_coordinates(latitude, longitude):
    params = dict(latitude=latitude, longitude=longitude, forecast_days=3)
    source = "Open-Meteo"
    metric = "apparent temperature"
    try:
        weather = fetch(WEATHER, dict(params, timezone="auto",
                        daily="apparent_temperature_max,precipitation_sum"))
        temp = peak(weather, "apparent_temperature_max")
        rain = peak(weather, "precipitation_sum")
    except AssessmentError:
        # Use three complete 24-hour windows from the next forecast hour.
        from datetime import datetime, timezone, timedelta
        source = "MET Norway"
        metric = "air temperature"
        response = fetch("https://api.met.no/weatherapi/locationforecast/2.0/compact",
                         dict(lat=round(latitude, 4), lon=round(longitude, 4)),
                         headers={"User-Agent": "ClimateGuard/1.0 github.com/BhuvaneshP63/climate-guard-ai"})
        now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
        now += timedelta(hours=(-now.hour) % 6)
        forecast = {entry.get("time"): entry.get("data", {}) for entry in
                    response.get("properties", {}).get("timeseries", [])}
        temperatures, rainfall = [], []
        hour = 0
        while hour < 72:
            stamp = (now + timedelta(hours=hour)).strftime("%Y-%m-%dT%H:00:00Z")
            entry = forecast.get(stamp, {})
            span = 6 if hour % 6 == 0 and "next_6_hours" in entry else 1
            period = entry.get(f"next_{span}_hours", {}).get("details", {})
            value = period.get("air_temperature_max", entry.get("instant", {}).get("details", {}).get("air_temperature"))
            amount = period.get("precipitation_amount")
            if not all(type(n) in (float, int) and isfinite(n) for n in (value, amount)):
                raise AssessmentError("Incomplete backup weather forecast")
            temperatures.append(value)
            rainfall.append((hour, amount))
            hour += span
        temp = max(temperatures)
        rain = max(sum(amount for hour, amount in rainfall if start <= hour < start + 24)
                   for start in (0, 24, 48))
    if temp is None or rain is None:
        raise AssessmentError("Incomplete weather forecast")
    try:
        river = peak(fetch(FLOOD, dict(params, daily="river_discharge")), "river_discharge")
    except AssessmentError:
        river = None
    heat = sum(temp >= threshold for threshold in (30, 35, 40))
    flood = sum(rain >= threshold for threshold in (10, 25, 50))
    if river is not None and river > 250:
        flood = max(flood, 3 if river > 500 else 2)
    return dict(latitude=round(latitude, 6), longitude=round(longitude, 6),
                forecastSource=source, temperatureMetric=metric, maxTemperature=round(temp, 2), maxRainfall=round(rain, 2),
                riverDischarge=round(river, 2) if river is not None else None,
                heatRisk=LEVELS[heat], floodRisk=LEVELS[flood],
                climateScore=round(0.6 * SCORES[flood] + 0.4 * SCORES[heat], 2))


@app.get("/api/risk/current")
def current_risk():
    name = place("location")
    if "latitude" in request.args or "longitude" in request.args:
        lat = request.args.get("latitude", type=float)
        lon = request.args.get("longitude", type=float)
        if lat is None or lon is None or not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise AssessmentError("Invalid coordinates", 400)
    else:
        match = geocode_location(name)
        if not match:
            raise AssessmentError("Location unavailable", 404)
        lat, lon = match["latitude"], match["longitude"]
    result = assess_risk_from_coordinates(lat, lon)
    score = result["climateScore"]
    return jsonify(**result, displayName=name, riskScore=score,
                   riskLevel=LEVELS[sum(score >= n for n in (40,60,75))])


@app.get("/predict")
def predict():
    city = place("city")
    return jsonify(city=city, **assess_risk_from_coordinates(*geocode(city)))


def sample_route_points(coordinates):
    if len(coordinates) <= 5:
        return coordinates
    return [coordinates[round(i * (len(coordinates) - 1) / 4)] for i in range(5)]


def analyze_route(route, number, assessments):
    geometry = route.get("geometry") or {}
    samples = sample_route_points(geometry.get("coordinates", []))
    points = []
    for lon, lat in samples:
        point = assessments[lat, lon]
        if point is not None:
            points.append(point)
    complete = bool(points) and len(points) == len(samples)
    score = round(sum(p["climateScore"] for p in points) / len(points), 2) if complete else None
    level = LEVELS[sum(score >= threshold for threshold in (40, 60, 75))] if complete else "UNKNOWN"
    steps = []
    for leg in route.get("legs", []):
        for step in leg.get("steps", []):
            maneuver = step.get("maneuver") or {}
            location = maneuver.get("location")
            if isinstance(location, list) and len(location) == 2:
                steps.append(dict(point=location, type=maneuver.get("type", "continue"),
                                  modifier=maneuver.get("modifier", ""), road=step.get("name", ""),
                                  exit=maneuver.get("exit"), instruction=step.get("instruction")))
    return dict(routeNumber=number, steps=steps, distanceKm=round(route["distance"] / 1000, 2),
                durationMinutes=round(route["duration"] / 60, 1), climateScore=score,
                riskLevel=level, riskScore=None, riskPoints=points, geometry=geometry,
                sampledCheckpoints=len(samples), assessedCheckpoints=len(points),
                heatRisk=max((p["heatRisk"] for p in points), key=LEVELS.index) if complete else "UNKNOWN",
                floodRisk=max((p["floodRisk"] for p in points), key=LEVELS.index) if complete else "UNKNOWN")


def normalized(value, values):
    span = max(values) - min(values)
    return (value - min(values)) * 100 / span if span else 0


def route_point(name, parameter):
    raw = request.args.get(parameter)
    if not raw:
        return geocode(name)
    try:
        lat, lon = map(float, raw.split(","))
        if -90 <= lat <= 90 and -180 <= lon <= 180:
            return lat, lon
    except ValueError:
        pass
    raise AssessmentError("Invalid route coordinates", 400)


@app.get("/api/forecast-alerts")
def forecast_alerts():
    if not request.args.get("point"):
        raise AssessmentError("Provide location coordinates", 400)
    assessment = assess_risk_from_coordinates(*route_point("", "point"))
    alerts = [{"hazard": hazard, "level": assessment[key]}
              for hazard, key in [("Heat", "heatRisk"), ("Flood", "floodRisk")]
              if assessment[key] != "LOW"]
    return jsonify(alerts=alerts)


@app.get("/safe-route")
def safe_route():
    start, destination = place("start"), place("destination")
    lat1, lon1 = route_point(start, "startPoint")
    lat2, lon2 = route_point(destination, "destinationPoint")
    raw = request.args.get("stops", "")
    stops = raw.split(";") if raw else []
    if len(stops) > 8:
        raise AssessmentError("Use at most eight intermediate stops", 400)
    points = [(lat1, lon1)]
    for stop in stops:
        try:
            lat, lon = map(float, stop.split(","))
            if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                raise ValueError()
        except ValueError:
            raise AssessmentError("Invalid stop coordinates", 400)
        points.append((lat, lon))
    points.append((lat2, lon2))
    coordinates = ";".join(f"{lon},{lat}" for lat, lon in points)
    options = dict(alternatives="false" if stops else "true", overview="full", steps="true", geometries="geojson")
    mode = request.args.get("mode", "car")
    if mode not in ("car", "motorcycle", "bicycle", "pedestrian"):
        raise AssessmentError("Unknown travel mode", 400)
    if mode == "car":
        data = car_directions(coordinates, options)
    else:
        query = dict(locations=[dict(lat=lat, lon=lon) for lat, lon in points],
                     costing=mode, directions_type="instructions", format="osrm", shape_format="geojson", alternates=0 if stops else 2)
        endpoint = os.getenv("CLIMATEGUARD_VALHALLA_URL", "https://valhalla1.openstreetmap.de/route")
        if mode == "motorcycle":
            preferences = {k: 0.0 for k in ("use_highways", "use_tolls")
                           if request.args.get(k) == "avoid"}
            if preferences:
                query["costing_options"] = {"motorcycle": preferences}
            data = motorcycle_directions(endpoint, query)
        else:
            try:
                data = fetch(endpoint, {"json": json.dumps(query)}, 10)
            except AssessmentError:
                service, vehicle = {"bicycle": ("bike", "cycling"), "pedestrian": ("foot", "walking")}[mode]
                try:
                    data = fetch(f"https://routing.openstreetmap.de/routed-{service}/route/v1/{vehicle}/{coordinates}", options, 10)
                except AssessmentError as fallback_error:
                    raise AssessmentError(f"{vehicle.capitalize()} directions are temporarily unavailable. Retry Show Route.", 503) from fallback_error
    return score_routes(start, destination, mode, data)


def motorcycle_directions(endpoint, query):
    try:
        result = fetch(endpoint, {"json": json.dumps(query)}, 10, headers={"X-Client-Id": "ClimateGuard"})
        if not result.get("routes"):
            raise AssessmentError("No primary route", 503)
        return {**result, "bikeProvider":"primary"}
    except AssessmentError:
        # A single itinerary is cheaper to compute. Preserve all stops and the motorcycle profile.
        params = {"json": json.dumps({**query, "alternates": 0})}
        backup = os.getenv("CLIMATEGUARD_MOTORCYCLE_BACKUP_URL")
        stadia_key = os.getenv("CLIMATEGUARD_STADIA_API_KEY", "").strip()
        if stadia_key and not backup:
            try:
                result = stadia_motorcycle_directions({**query, "alternates": 0}, stadia_key)
            except AssessmentError:
                record_status("https://api.stadiamaps.com", False)
                raise
            record_status("https://api.stadiamaps.com", True)
            return {**result, "bikeProvider":"Stadia backup"}
        try:
            return {**fetch(backup or endpoint, params, 20), "bikeProvider":"backup" if backup else "primary retry"}
        except AssessmentError as error:
            detail = ("The configured backup also failed." if backup else
                      "The running server has no Stadia backup key. Set CLIMATEGUARD_STADIA_API_KEY and restart ClimateGuard.")
            raise AssessmentError(f"Bike directions unavailable. {detail}", 503) from error


def stadia_motorcycle_directions(query, key):
    payload = {"locations": query["locations"], "costing": "motorcycle", "units": "kilometers"}
    if "costing_options" in query:
        payload["costing_options"] = query["costing_options"]
    try:
        response = requests.post("https://api.stadiamaps.com/route/v1", json=payload,
                                 headers={"Authorization": f"Stadia-Auth {key}"}, timeout=15)
        messages = {
            401: "Stadia rejected the backup key. Check the key and restart ClimateGuard.",
            403: "Stadia denied routing access. Check the property's routing permissions.",
            429: "Stadia's routing limit was reached. Check the property's usage.",
        }
        if response.status_code in messages:
            raise AssessmentError(messages[response.status_code], 503)
        if response.status_code == 400:
            try:
                detail = response.json().get("error") or response.json().get("message")
            except (ValueError, AttributeError):
                detail = None
            reason = detail.replace(key, "[redacted]")[:200] if isinstance(detail, str) else "Check that each stop is on a routable road."
            raise AssessmentError(f"Stadia rejected this motorcycle route. {reason}", 400)
        if not response.ok:
            raise AssessmentError(f"Stadia returned HTTP {response.status_code} for this bike route.", 502)
        data = response.json()
    except requests.RequestException as error:
        raise AssessmentError("The server could not complete the Stadia bike routing request.", 503) from error
    try:
        trip = data["trip"]
        coordinates, legs = [], []
        for leg in trip["legs"]:
            shape = decode_stadia_shape(leg["shape"])
            steps = [{"instruction": turn["instruction"],
                      "maneuver": {"location": shape[turn["begin_shape_index"]]}}
                     for turn in leg.get("maneuvers", [])]
            coordinates.extend(shape[1:] if coordinates[-1:] == shape[:1] else shape)
            legs.append({"steps": steps})
        if len(coordinates) < 2:
            raise ValueError("Missing route geometry")
        return {"routes": [{"geometry": {"type": "LineString", "coordinates": coordinates},
                            "distance": trip["summary"]["length"] * 1000,
                            "duration": trip["summary"]["time"], "legs": legs}]}
    except (KeyError, TypeError, IndexError, ValueError) as error:
        raise AssessmentError("Stadia returned an unreadable bike route.", 502) from error


def decode_stadia_shape(encoded):
    coordinates = []
    position = [0, 0]
    cursor = 0
    while cursor < len(encoded):
        for axis in range(2):
            value = shift = 0
            while True:
                chunk = ord(encoded[cursor]) - 63
                cursor += 1
                if not 0 <= chunk <= 63 or shift > 30:
                    raise ValueError("Invalid encoded coordinate")
                value |= (chunk & 31) << shift
                if chunk < 32:
                    break
                shift += 5
            position[axis] += ~(value >> 1) if value & 1 else value >> 1
        coordinates.append([position[1] / 1e6, position[0] / 1e6])
    return coordinates


def car_directions(coordinates, options):
    try:
        data = fetch(f"{ROUTER}/{coordinates}", options, 10)
    except AssessmentError:
        try:
            data = fetch(f"https://routing.openstreetmap.de/routed-car/route/v1/driving/{coordinates}", options, 12)
        except AssessmentError as error:
            raise AssessmentError("Road directions are temporarily unavailable. Try Show Route again.", 503) from error
    return data


def score_routes(start, destination, mode, data):
    routes = data.get("routes")
    if not routes:
        raise AssessmentError(f"No {mode} route found", 404)

    def lookup(coordinate):
        lat, lon = coordinate
        try:
            return assess_risk_from_coordinates(lat, lon)
        except AssessmentError:
            return None

    checkpoints = dict.fromkeys(
        (lat, lon) for route in routes
        for lon, lat in sample_route_points((route.get("geometry") or {}).get("coordinates", []))
    )
    with ThreadPoolExecutor(max_workers=4) as pool:
        assessments = dict(zip(checkpoints, pool.map(lookup, checkpoints)))
    results = [analyze_route(route, i, assessments) for i, route in enumerate(routes, 1)]
    snapshot = read_snapshot()
    live = refresh_live_health()
    snapshot = {**snapshot, "notices": snapshot["notices"] + live["notices"]}
    for result, road in zip(results, routes):
        result["districtsCrossed"] = sorted(name.title() for name in crossed(road["geometry"]["coordinates"]))
        matched = route_notices(road["geometry"]["coordinates"], (start, destination), snapshot=snapshot)
        result["healthAlerts"] = [a for a in matched if a["kind"] not in ("flood","road")]
        result["roadNotices"] = [a for a in matched if a["kind"] == "road"]
        result["floodNotices"] = [a for a in matched if a["kind"] == "flood"]
    eligible = [r for r in results if r["climateScore"] is not None]
    distances = [routes[r["routeNumber"] - 1]["distance"] for r in eligible]
    durations = [routes[r["routeNumber"] - 1]["duration"] for r in eligible]
    for route, distance, duration in zip(eligible, distances, durations):
        route["riskScore"] = round(0.7 * route["climateScore"]
                                   + 0.2 * normalized(distance, distances)
                                   + 0.1 * normalized(duration, durations), 2)
    best = min(eligible, key=lambda r: (sum(a["kind"] == "containment" for a in r["healthAlerts"]), r["riskScore"] if r["riskScore"] is not None else float("inf"), r["durationMinutes"]), default=None)
    message = (f"Route {best['routeNumber']} is suggested by known zone crossings and available climate scores."
               if best else "Insufficient forecast coverage to recommend a route.")
    return jsonify(bikeProvider=data.get("bikeProvider"), liveHealth={k:live[k] for k in ("status","checkedAt","lastSuccessAt","source")}, healthCheckedAt=snapshot.get("checkedAt"), mode=mode, start=start, destination=destination, routeCount=len(results),
                   recommendation=message, safestRoute=best, allRoutes=results)


if __name__ == "__main__":
    app.run(port=5000)

