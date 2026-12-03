package com.climateguard.risk;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.climateguard.weather.WeatherResponse;
import com.climateguard.weather.WeatherService;

@RestController
public class RiskController {

    private final RiskService riskService;
    private final WeatherService weatherService;

    public RiskController(RiskService riskService,
                          WeatherService weatherService) {
        this.riskService = riskService;
        this.weatherService = weatherService;
    }

    @GetMapping("/api/risk/current")
    public RiskResponse getCurrentRisk() {

        double latitude = 11.0168;
        double longitude = 76.9558;

        WeatherResponse weather =
                weatherService.getCurrentWeather(latitude, longitude);

        return riskService.calculateRisk(
                weather.getRainfall(),
                weather.getTemperature(),
                weather.getHumidity()
        );
    }
}