import unittest
from unittest.mock import patch

from app import AssessmentError, app, assess_risk_from_coordinates


class AssessmentTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_blank_city(self):
        self.assertEqual(self.client.get("/predict?city=%20").status_code, 400)

    @patch("app.fetch", return_value={})
    def test_missing_city(self, fetch):
        self.assertEqual(self.client.get("/predict?city=Missing").status_code, 404)

    @patch("app.fetch", return_value={"daily": {"precipitation_sum": [None]}})
    def test_absent_weather(self, fetch):
        with self.assertRaises(AssessmentError):
            assess_risk_from_coordinates(11, 77)

    @patch("app.fetch", side_effect=[
        {"daily": {"precipitation_sum": [0], "apparent_temperature_max": [35]}},
        AssessmentError("Flood service offline")])
    def test_missing_river_preserves_weather(self, fetch):
        result = assess_risk_from_coordinates(11, 77)
        self.assertIsNone(result["riverDischarge"])
        self.assertEqual(result["climateScore"], 42)

    @patch("app.geocode", return_value=(11, 77))
    @patch("app.fetch")
    @patch("app.assess_risk_from_coordinates")
    def test_route_coverage_and_shared_checkpoint(self, assess, fetch, geocode):
        def route(coords, distance):
            return dict(geometry=dict(coordinates=coords), distance=distance, duration=600)
        fetch.return_value = dict(routes=[route([[77, 11], [78, 12]], 500),
                                          route([[77, 11], [79, 13]], 900)])
        point = dict(climateScore=50, heatRisk="MODERATE", floodRisk="MODERATE")
        def forecast(lat, lon):
            if lon == 78:
                raise AssessmentError("Offline")
            return point

        assess.side_effect = forecast
        url = "/safe-route?start=A&destination=B"
        result = self.client.get(url).get_json()
        self.assertEqual(assess.call_count, 3)
        self.assertEqual(result["safestRoute"]["routeNumber"], 2)
        self.assertIsNone(result["allRoutes"][0]["riskScore"])
        assess.side_effect = AssessmentError("Offline")
        self.assertIsNone(self.client.get(url).get_json()["safestRoute"])

