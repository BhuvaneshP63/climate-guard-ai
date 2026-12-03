package com.climateguard.risk;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SafeRouteController {

    private final MlService safeRouteService;

    public SafeRouteController(MlService safeRouteService) {
        this.safeRouteService = safeRouteService;
    }

    @GetMapping(value = "/api/safe-route", produces = "application/json")
    public String getSafeRoute(
            @RequestParam String start,
            @RequestParam String destination,
            @RequestParam(required = false) String startPoint,
            @RequestParam(required = false) String destinationPoint,
            @RequestParam(defaultValue = "car") String mode,
            @RequestParam(defaultValue = "") String stops) {

        return safeRouteService.getSafeRoute(start, destination, startPoint, destinationPoint, mode, stops);
    }
}
