package com.climateguard.risk;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.http.MediaType;

@RestControllerAdvice(assignableTypes = {MlController.class, SafeRouteController.class})
public class AssessmentErrors {
    @ExceptionHandler(RestClientResponseException.class)
    ResponseEntity<String> providerError(RestClientResponseException error) {
        return ResponseEntity.status(error.getStatusCode()).contentType(MediaType.APPLICATION_JSON)
                .body(error.getResponseBodyAsString());
    }

    @ExceptionHandler(ResourceAccessException.class)
    ResponseEntity<Map<String, String>> unavailable() {
        return ResponseEntity.status(503).body(Map.of("error", "Assessment service unavailable"));
    }
}
