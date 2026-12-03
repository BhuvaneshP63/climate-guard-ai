"""Forecast-based city assessment and driving-route comparison."""
from concurrent.futures import ThreadPoolExecutor
from math import isfinite

from flask import Flask, jsonify, request
import requests

app = Flask(__name__)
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


def fetch(url, params, timeout=10):
    try:
        response = requests.get(url, params=params, timeout=timeout)
        response.raise_for_status()
        data = response.json()
        if isinstance(data, dict):
            return data
    except (requests.RequestException, ValueError) as error:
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
    weather = fetch(WEATHER, dict(params, timezone="auto",
                    daily="apparent_temperature_max,precipitation_sum"))
    temp = peak(weather, "apparent_temperature_max")
    rain = peak(weather, "precipitation_sum")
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
                maxTemperature=round(temp, 2), maxRainfall=round(rain, 2),
                riverDischarge=round(river, 2) if river is not None else None,
                heatRisk=LEVELS[heat], floodRisk=LEVELS[flood],
                climateScore=round(0.6 * SCORES[flood] + 0.4 * SCORES[heat], 2))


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
    return dict(routeNumber=number, distanceKm=round(route["distance"] / 1000, 2),
                durationMinutes=round(route["duration"] / 60, 1), climateScore=score,
                riskLevel=level, riskScore=None, riskPoints=points, geometry=geometry,
                sampledCheckpoints=len(samples), assessedCheckpoints=len(points),
                heatRisk=max((p["heatRisk"] for p in points), key=LEVELS.index) if complete else "UNKNOWN",
                floodRisk=max((p["floodRisk"] for p in points), key=LEVELS.index) if complete else "UNKNOWN")


def normalized(value, values):
    span = max(values) - min(values)
    return (value - min(values)) * 100 / span if span else 0


@app.get("/safe-route")
def safe_route():
    start, destination = place("start"), place("destination")
    lat1, lon1 = geocode(start)
    lat2, lon2 = geocode(destination)
    data = fetch(f"{ROUTER}/{lon1},{lat1};{lon2},{lat2}",
                 dict(alternatives="true", overview="simplified", geometries="geojson"), 20)
    routes = data.get("routes")
    if not routes:
        raise AssessmentError("No driving route found", 404)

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
    eligible = [r for r in results if r["climateScore"] is not None]
    distances = [routes[r["routeNumber"] - 1]["distance"] for r in eligible]
    durations = [routes[r["routeNumber"] - 1]["duration"] for r in eligible]
    for route, distance, duration in zip(eligible, distances, durations):
        route["riskScore"] = round(0.7 * route["climateScore"]
                                   + 0.2 * normalized(distance, distances)
                                   + 0.1 * normalized(duration, durations), 2)
    best = min(eligible, key=lambda r: r["riskScore"], default=None)
    message = (f"Route {best['routeNumber']} has the lowest combined score among assessed routes."
               if best else "Insufficient forecast coverage to recommend a route.")
    return jsonify(start=start, destination=destination, routeCount=len(results),
                   recommendation=message, safestRoute=best, allRoutes=results)


if __name__ == "__main__":
    app.run(port=5000)
