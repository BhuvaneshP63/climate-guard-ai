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
            @RequestParam String destination) {

        return safeRouteService.getSafeRoute(start, destination);
    }
}
