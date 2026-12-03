package com.climateguard.weather;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class WeatherController {

    private final WeatherService weatherService;

    public WeatherController(WeatherService weatherService) {
        this.weatherService = weatherService;
    }

    @GetMapping("/api/weather/current")
    public WeatherResponse getCurrentWeather(
            @RequestParam double lat,
            @RequestParam double lon) {

        return weatherService.getCurrentWeather(lat, lon);
    }
}