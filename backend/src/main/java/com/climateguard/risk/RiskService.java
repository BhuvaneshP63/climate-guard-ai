package com.climateguard.risk;

import org.springframework.stereotype.Service;

@Service
public class RiskService {

    public RiskResponse calculateRisk(
            double rainfall,
            double temperature,
            double humidity) {

    	double floodProbability = Math.max(0, Math.min(rainfall * 2, 100));

    	double waterloggingProbability =
    	        Math.max(0, Math.min((rainfall * 1.5) + 10, 100));

        double heatRisk = 0;

        if (temperature >= 35) {
            heatRisk = 80;
        } else if (temperature >= 30) {
            heatRisk = 50;
        } else {
            heatRisk = 20;
        }

        double riskScore = Math.max(
                floodProbability,
                Math.max(waterloggingProbability, heatRisk)
        );

        String riskLevel;

        if (riskScore >= 75) {
            riskLevel = "CRITICAL";
        } else if (riskScore >= 50) {
            riskLevel = "HIGH";
        } else if (riskScore >= 25) {
            riskLevel = "MODERATE";
        } else {
            riskLevel = "LOW";
        }

        return new RiskResponse(
                riskScore,
                riskLevel,
                floodProbability,
                waterloggingProbability,
                heatRisk
        );
    }
}