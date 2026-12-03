package com.climateguard.risk;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class MlController {

    private final MlService mlService;

    public MlController(MlService mlService) {
        this.mlService = mlService;
    }

    @GetMapping(value = "/api/places", produces = "application/json")
    public String places(@RequestParam String q) {
        return mlService.findPlaces(q);
    }

    @GetMapping(value = "/api/ml/predict", produces = "application/json")
    public String predict(@RequestParam String city) {

        return mlService.getPrediction(city);
    }
}
