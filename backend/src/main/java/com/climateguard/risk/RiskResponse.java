package com.climateguard.risk;

public class RiskResponse {

    private double riskScore;
    private String riskLevel;
    private double floodProbability;
    private double waterloggingProbability;
    private double heatRisk;

    public RiskResponse() {
    }

    public RiskResponse(double riskScore, String riskLevel,
                        double floodProbability,
                        double waterloggingProbability,
                        double heatRisk) {
        this.riskScore = riskScore;
        this.riskLevel = riskLevel;
        this.floodProbability = floodProbability;
        this.waterloggingProbability = waterloggingProbability;
        this.heatRisk = heatRisk;
    }

    public double getRiskScore() {
        return riskScore;
    }

    public void setRiskScore(double riskScore) {
        this.riskScore = riskScore;
    }

    public String getRiskLevel() {
        return riskLevel;
    }

    public void setRiskLevel(String riskLevel) {
        this.riskLevel = riskLevel;
    }

    public double getFloodProbability() {
        return floodProbability;
    }

    public void setFloodProbability(double floodProbability) {
        this.floodProbability = floodProbability;
    }

    public double getWaterloggingProbability() {
        return waterloggingProbability;
    }

    public void setWaterloggingProbability(double waterloggingProbability) {
        this.waterloggingProbability = waterloggingProbability;
    }

    public double getHeatRisk() {
        return heatRisk;
    }

    public void setHeatRisk(double heatRisk) {
        this.heatRisk = heatRisk;
    }
}