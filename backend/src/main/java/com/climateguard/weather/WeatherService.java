package com.climateguard.weather;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@Service
public class WeatherService {

    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    public WeatherService() {
        this.httpClient = HttpClient.newHttpClient();
        this.objectMapper = new ObjectMapper();
    }

    public WeatherResponse getCurrentWeather(double latitude, double longitude) {

        try {
            String url = "https://api.open-meteo.com/v1/forecast"
                    + "?latitude=" + latitude
                    + "&longitude=" + longitude
                    + "&current=temperature_2m,relative_humidity_2m,"
                    + "apparent_temperature,precipitation,wind_speed_10m,"
                    + "weather_code";

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(java.time.Duration.ofSeconds(10))
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(
                    request,
                    HttpResponse.BodyHandlers.ofString()
            );

            JsonNode root = objectMapper.readTree(response.body());
            JsonNode current = root.get("current");

            double temperature =
                    current.get("temperature_2m").asDouble();

            double humidity =
                    current.get("relative_humidity_2m").asDouble();

            double feelsLike =
                    current.get("apparent_temperature").asDouble();

            double rainfall =
                    current.get("precipitation").asDouble();

            double windSpeed =
                    current.get("wind_speed_10m").asDouble();

            int weatherCode =
                    current.get("weather_code").asInt();

            String condition = getWeatherCondition(weatherCode);

            return new WeatherResponse(
                    latitude + ", " + longitude,
                    temperature,
                    humidity,
                    windSpeed,
                    rainfall,
                    feelsLike,
                    condition
            );

        } catch (Exception e) {
            throw new RuntimeException("Failed to fetch weather data", e);
        }
    }

    private String getWeatherCondition(int code) {

        if (code == 0) {
            return "Clear Sky";
        } else if (code <= 3) {
            return "Partly Cloudy";
        } else if (code <= 48) {
            return "Fog";
        } else if (code <= 67) {
            return "Rain";
        } else if (code <= 77) {
            return "Snow";
        } else if (code <= 82) {
            return "Rain Showers";
        } else if (code <= 99) {
            return "Thunderstorm";
        }

        return "Unknown";
    }
}
