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


    @patch("app.assess_risk_from_coordinates", return_value=dict(climateScore=20, heatRisk="LOW", floodRisk="LOW"))
    @patch("app.fetch")
    def test_coimbatore_route_retries_secondary_provider(self, fetch, assess):
        coordinates = [[76.9558, 11.0168], [77.002, 11.076]]
        road = dict(geometry=dict(type="LineString", coordinates=coordinates), distance=10000, duration=900)
        fetch.side_effect = [AssessmentError("Primary offline"), dict(routes=[road])]
        url = "/safe-route?start=Coimbatore&destination=Saravanampatti&startPoint=11.0168,76.9558&destinationPoint=11.076,77.002"
        result = self.client.get(url)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json["safestRoute"]["geometry"]["coordinates"], coordinates)
        self.assertIn("routing.openstreetmap.de", fetch.call_args.args[0])
        fetch.side_effect = AssessmentError("Offline")
        unavailable = self.client.get(url)
        self.assertEqual(unavailable.status_code, 503)
        self.assertIn("Road directions", unavailable.json["error"])
