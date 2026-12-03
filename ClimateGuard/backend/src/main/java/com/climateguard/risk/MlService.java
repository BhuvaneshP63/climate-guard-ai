package com.climateguard.risk;

import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class MlService {
    private final RestClient client;

    public MlService(@Value("${climateguard.assessment-url:http://127.0.0.1:5000}") String baseUrl) {
        var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(120));
        client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    public String findPlaces(String query) {
        return client.get().uri("/api/places?q={query}", query).retrieve().body(String.class);
    }

    public String getPrediction(String city) {
        return client.get().uri("/predict?city={city}", city).retrieve().body(String.class);
    }

    public String getSafeRoute(String start, String destination, String startPoint, String destinationPoint, String mode, String stops) {
        return client.get().uri("/safe-route?start={start}&destination={destination}&startPoint={a}&destinationPoint={b}&mode={mode}&stops={stops}",
                start, destination, startPoint == null ? "" : startPoint, destinationPoint == null ? "" : destinationPoint, mode, stops)
                .retrieve().body(String.class);
    }
}
