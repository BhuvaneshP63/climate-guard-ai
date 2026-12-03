"""Existing dashboard endpoints, including development risk estimates."""
import math
import requests
from flask import Blueprint, jsonify, request

dashboard = Blueprint("dashboard", __name__)

LOCATION_RISK_DATA = {

    "coimbatore": {
        "displayName": "Coimbatore, Tamil Nadu, India",
        "latitude": 11.0168,
        "longitude": 76.9558,
        "riskScore": 32,
        "riskLevel": "Low",
        "floodProbability": 18,
        "waterloggingProbability": 12,
        "heatRisk": 26,
        "summary": "Current climate conditions indicate a low overall risk level."
    },

    "chennai": {
        "displayName": "Chennai Corporation, Chennai, Tamil Nadu, India",
        "latitude": 13.0836,
        "longitude": 80.2702,
        "riskScore": 42,
        "riskLevel": "Moderate",
        "floodProbability": 18,
        "waterloggingProbability": 32,
        "heatRisk": 83,
        "summary": "Moderate climate risk detected. Monitor changing weather conditions before travelling."
    },

    "salem": {
        "displayName": "Salem, Tamil Nadu, India",
        "latitude": 11.6643,
        "longitude": 78.1460,
        "riskScore": 38,
        "riskLevel": "Low",
        "floodProbability": 20,
        "waterloggingProbability": 16,
        "heatRisk": 54,
        "summary": "Moderate weather-related conditions detected. Normal travel precautions are recommended."
    },

    "madurai": {
        "displayName": "Madurai, Tamil Nadu, India",
        "latitude": 9.9252,
        "longitude": 78.1198,
        "riskScore": 41,
        "riskLevel": "Moderate",
        "floodProbability": 22,
        "waterloggingProbability": 18,
        "heatRisk": 62,
        "summary": "Moderate climate risk detected. Stay aware of local weather conditions."
    },

    "tiruchirappalli": {
        "displayName": "Tiruchirappalli, Tamil Nadu, India",
        "latitude": 10.7905,
        "longitude": 78.7047,
        "riskScore": 36,
        "riskLevel": "Low",
        "floodProbability": 17,
        "waterloggingProbability": 15,
        "heatRisk": 58,
        "summary": "Current conditions indicate relatively low risk."
    },

    "trichy": {
        "displayName": "Tiruchirappalli, Tamil Nadu, India",
        "latitude": 10.7905,
        "longitude": 78.7047,
        "riskScore": 36,
        "riskLevel": "Low",
        "floodProbability": 17,
        "waterloggingProbability": 15,
        "heatRisk": 58,
        "summary": "Current conditions indicate relatively low risk."
    },

    "tirunelveli": {
        "displayName": "Tirunelveli, Tamil Nadu, India",
        "latitude": 8.7139,
        "longitude": 77.7567,
        "riskScore": 35,
        "riskLevel": "Low",
        "floodProbability": 19,
        "waterloggingProbability": 14,
        "heatRisk": 49,
        "summary": "Current climate conditions indicate relatively low risk."
    },

    "tenkasi": {
        "displayName": "Tenkasi, Tamil Nadu, India",
        "latitude": 8.9597,
        "longitude": 77.3152,
        "riskScore": 34,
        "riskLevel": "Low",
        "floodProbability": 21,
        "waterloggingProbability": 17,
        "heatRisk": 43,
        "summary": "Current conditions indicate relatively low climate risk."
    }
}


# ============================================================
# HELPERS
# ============================================================

def normalize_location(location):

    if not location:
        return ""

    location = str(location).strip().lower()

    location = location.replace(",", " ")
    location = " ".join(location.split())

    aliases = {
        "coimbatore tamil nadu": "coimbatore",
        "coimbatore tamil nadu india": "coimbatore",

        "chennai tamil nadu": "chennai",
        "chennai tamil nadu india": "chennai",

        "salem tamil nadu": "salem",
        "salem tamil nadu india": "salem",

        "madurai tamil nadu": "madurai",
        "madurai tamil nadu india": "madurai",

        "trichy": "trichy",
        "trichy tamil nadu": "trichy",

        "tiruchirappalli": "tiruchirappalli",

        "tirunelveli tamil nadu": "tirunelveli",

        "tenkasi tamil nadu": "tenkasi",
        "tenkasi tamil nadu india": "tenkasi"
    }

    if location in aliases:
        return aliases[location]

    for key in LOCATION_RISK_DATA:

        if key in location:
            return key

    return location


def calculate_development_risk(latitude, longitude):

    seed = abs(
        math.sin(
            latitude * 12.9898 +
            longitude * 78.233
        )
    )

    flood = int(10 + seed * 35)
    waterlogging = int(8 + seed * 30)
    heat = int(25 + seed * 55)

    score = int(
        flood * 0.35 +
        waterlogging * 0.25 +
        heat * 0.40
    )

    if score < 35:
        level = "Low"
    elif score < 65:
        level = "Moderate"
    else:
        level = "High"

    return {
        "riskScore": score,
        "riskLevel": level,
        "floodProbability": flood,
        "waterloggingProbability": waterlogging,
        "heatRisk": heat,
        "summary": (
            f"{level} climate risk detected for this location. "
            "Monitor local weather conditions before travelling."
        )
    }


# ============================================================
# GEOCODING
# ============================================================

def geocode_location(location):

    if not location:
        return None

    normalized = normalize_location(location)

    # Known locations first
    if normalized in LOCATION_RISK_DATA:

        data = LOCATION_RISK_DATA[normalized]

        return {
            "displayName": data["displayName"],
            "latitude": data["latitude"],
            "longitude": data["longitude"]
        }

    # OpenStreetMap fallback
    try:

        response = requests.get(
            "https://nominatim.openstreetmap.org/search",
            params={
                "q": f"{location}, Tamil Nadu, India",
                "format": "json",
                "limit": 1
            },
            headers={
                "User-Agent": "ClimateGuard-Hackathon-App/1.0"
            },
            timeout=8
        )

        if response.status_code != 200:
            return None

        results = response.json()

        if not results:
            return None

        result = results[0]

        return {
            "displayName": result.get(
                "display_name",
                location
            ),
            "latitude": float(result["lat"]),
            "longitude": float(result["lon"])
        }

    except Exception as error:

        print("Geocoding error:", error)

        return None


# ============================================================
# HEALTH
# ============================================================

@dashboard.route("/health", methods=["GET"])
def health():

    return jsonify({
        "service": "ClimateGuard Flask API",
        "status": "ok"
    })


# ============================================================
# CURRENT RISK
# ============================================================

@dashboard.route("/api/risk/current", methods=["GET"])
def current_risk():

    location = request.args.get(
        "location",
        "Coimbatore"
    ).strip()

    if not location:
        location = "Coimbatore"

    normalized = normalize_location(location)

    if "latitude" in request.args or "longitude" in request.args:
        lat = request.args.get("latitude", type=float)
        lon = request.args.get("longitude", type=float)
        if lat is None or lon is None or not (-90 <= lat <= 90 and -180 <= lon <= 180):
            return jsonify(error="Invalid location coordinates"), 400
        known = LOCATION_RISK_DATA.get(normalized)
        if not known or abs(lat - known["latitude"]) > .02 or abs(lon - known["longitude"]) > .02:
            data = calculate_development_risk(lat, lon)
            return jsonify(dict(data, displayName=location, location=location, latitude=lat, longitude=lon))

    # Known location
    if normalized in LOCATION_RISK_DATA:

        data = LOCATION_RISK_DATA[normalized]

        return jsonify({
            "displayName": data["displayName"],
            "location": location,
            "latitude": data["latitude"],
            "longitude": data["longitude"],
            "riskScore": data["riskScore"],
            "riskLevel": data["riskLevel"],
            "floodProbability": data["floodProbability"],
            "waterloggingProbability": data["waterloggingProbability"],
            "heatRisk": data["heatRisk"],
            "summary": data["summary"]
        })

    # Unknown location
    coordinates = geocode_location(location)

    if coordinates:

        generated = calculate_development_risk(
            coordinates["latitude"],
            coordinates["longitude"]
        )

        return jsonify({
            "displayName": coordinates["displayName"],
            "location": location,
            "latitude": coordinates["latitude"],
            "longitude": coordinates["longitude"],
            "riskScore": generated["riskScore"],
            "riskLevel": generated["riskLevel"],
            "floodProbability": generated["floodProbability"],
            "waterloggingProbability": generated["waterloggingProbability"],
            "heatRisk": generated["heatRisk"],
            "summary": generated["summary"]
        })

    # Safe fallback
    fallback = calculate_development_risk(
        11.0168,
        76.9558
    )

    return jsonify({
        "displayName": location,
        "location": location,
        "latitude": 11.0168,
        "longitude": 76.9558,
        "riskScore": fallback["riskScore"],
        "riskLevel": fallback["riskLevel"],
        "floodProbability": fallback["floodProbability"],
        "waterloggingProbability": fallback["waterloggingProbability"],
        "heatRisk": fallback["heatRisk"],
        "summary": (
            "Location data is temporarily unavailable. "
            "Showing development risk data."
        )
    })


# ============================================================
# WEATHER
# ============================================================

def weather_code_to_condition(code):

    weather_codes = {

        0: "Clear sky",

        1: "Mainly clear",
        2: "Partly cloudy",
        3: "Overcast",

        45: "Fog",
        48: "Depositing rime fog",

        51: "Light drizzle",
        53: "Moderate drizzle",
        55: "Dense drizzle",

        61: "Slight rain",
        63: "Moderate rain",
        65: "Heavy rain",

        71: "Slight snowfall",
        73: "Moderate snowfall",
        75: "Heavy snowfall",

        80: "Slight rain showers",
        81: "Moderate rain showers",
        82: "Violent rain showers",

        95: "Thunderstorm",
        96: "Thunderstorm with hail",
        99: "Thunderstorm with heavy hail"
    }

    return weather_codes.get(
        int(code),
        "Unknown"
    )


def get_weather_data(latitude, longitude, location_name):

    try:

        response = requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": latitude,
                "longitude": longitude,
                "current": (
                    "temperature_2m,"
                    "relative_humidity_2m,"
                    "apparent_temperature,"
                    "precipitation,"
                    "weather_code,"
                    "wind_speed_10m"
                ),
                "timezone": "auto"
            },
            timeout=10
        )

        if response.status_code != 200:
            return None

        data = response.json()

        current = data.get("current")

        if not current:
            return None

        weather_code = current.get(
            "weather_code",
            0
        )

        return {
            "location": location_name,

            "temperature": round(
                float(
                    current.get(
                        "temperature_2m",
                        0
                    )
                ),
                1
            ),

            "condition":
                weather_code_to_condition(
                    weather_code
                ),

            "humidity": int(
                current.get(
                    "relative_humidity_2m",
                    0
                )
            ),

            "windSpeed": round(
                float(
                    current.get(
                        "wind_speed_10m",
                        0
                    )
                ),
                1
            ),

            "rainfall": round(
                float(
                    current.get(
                        "precipitation",
                        0
                    )
                ),
                1
            ),

            "feelsLike": round(
                float(
                    current.get(
                        "apparent_temperature",
                        0
                    )
                ),
                1
            ),

            "latitude": latitude,
            "longitude": longitude
        }

    except Exception as error:

        print("Weather error:", error)

        return None


def backup_weather(latitude, longitude, location):
    from datetime import datetime, timezone
    try:
        response = requests.get(
            "https://api.met.no/weatherapi/locationforecast/2.0/compact",
            params={"lat":round(latitude, 4), "lon":round(longitude, 4)},
            headers={"User-Agent":"ClimateGuard/1.0 (https://github.com/BhuvaneshP63/climate-guard-ai)"},
            timeout=10)
        response.raise_for_status()
        now = datetime.now(timezone.utc)
        def age(row):
            return abs((datetime.fromisoformat(row["time"].replace("Z", "+00:00")) - now).total_seconds())
        row = min(response.json()["properties"]["timeseries"], key=age)
        if age(row) > 3600:
            return None
        instant = row["data"]["instant"]["details"]
        period = row["data"].get("next_1_hours", {})
        return dict(location=location, latitude=latitude, longitude=longitude,
                    source="MET Norway", validAt=row["time"], temperature=instant["air_temperature"],
                    humidity=instant["relative_humidity"], windSpeed=round(3.6 * instant["wind_speed"], 1),
                    rainfall=period.get("details", {}).get("precipitation_amount"), feelsLike=None,
                    condition=period.get("summary", {}).get("symbol_code", "").split("_")[0].capitalize())
    except (requests.RequestException, ValueError, KeyError, TypeError):
        return None


@dashboard.route("/api/weather/current", methods=["GET"])
@dashboard.route("/weather/current", methods=["GET"])
def current_weather():

    location = request.args.get(
        "location",
        ""
    ).strip()

    latitude = request.args.get("latitude")
    longitude = request.args.get("longitude")

    # --------------------------------------------------------
    # If coordinates are provided
    # --------------------------------------------------------

    if latitude is not None or longitude is not None:

        try:

            latitude = float(latitude)
            longitude = float(longitude)
            if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
                raise ValueError("Out of bounds")
        except (ValueError, TypeError):
            return jsonify({
                "error": "Invalid latitude or longitude."
            }), 400

        location_name = (
            location or
            "Selected Location"
        )

    # --------------------------------------------------------
    # Otherwise use location name
    # --------------------------------------------------------

    elif location:

        coordinates = geocode_location(location)

        if coordinates:

            latitude = coordinates["latitude"]
            longitude = coordinates["longitude"]

            location_name = coordinates["displayName"]

        else:

            return jsonify({
                "error":
                    f"Unable to find location: {location}"
            }), 404

    # --------------------------------------------------------
    # Default
    # --------------------------------------------------------

    else:

        latitude = 11.0168
        longitude = 76.9558
        location_name = (
            "Coimbatore, Tamil Nadu"
        )

    # --------------------------------------------------------
    # Get live weather
    # --------------------------------------------------------

    weather = get_weather_data(
        latitude,
        longitude,
        location_name
    )

    if weather:

        return jsonify(weather)

    return jsonify({
        "error":
            "Unable to load live weather data right now."
    }), 503
