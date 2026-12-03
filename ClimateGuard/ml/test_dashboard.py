import io
import unittest
import zipfile
from unittest.mock import patch

import app
import places


class DashboardTests(unittest.TestCase):
    def setUp(self):
        self.client = app.app.test_client()

    def test_alerts_follow_selected_coordinates(self):
        for heat, flood, count in [("LOW", "LOW", 0), ("HIGH", "MODERATE", 2)]:
            with patch.object(app, "assess_risk_from_coordinates",
                              return_value=dict(heatRisk=heat, floodRisk=flood)) as assess:
                result = self.client.get("/api/forecast-alerts?point=11.01,76.95")
                assess.assert_called_once_with(11.01, 76.95)
                self.assertEqual(len(result.json["alerts"]), count)
        with patch.object(app, "assess_risk_from_coordinates", side_effect=app.AssessmentError("Unavailable")):
            self.assertEqual(self.client.get("/api/forecast-alerts?point=11,77").status_code, 502)

    def test_postal_directory_keeps_only_matching_state_and_prefix(self):
        content = io.BytesIO()
        with zipfile.ZipFile(content, "w") as archive:
            archive.writestr("IN.txt", "IN\t600001\tExample\tTamil Nadu\t\tDistrict\t\t\t\t11\t77\n"
                             "IN\t600002\tExample\tKerala\t\tOther\t\t\t\t11\t77\n")
        with patch.object(places, "rows", places.parse_directory(content.getvalue())):
            response = self.client.get("/api/places?q=EXAm")
            self.assertEqual(response.json["places"], [
                dict(name="Example, District, 600001, Tamil Nadu", latitude=11, longitude=77)])

    def test_bundled_directory_supports_tamil_and_area_filters(self):
        with patch.object(places, "rows", (("unused", "Unused", 11, 77),)):
            def lookup(term):
                return self.client.get("/api/places", query_string={"q": term}).get_json()["places"]

            english = lookup("keeramper, Nagapattinam")
            self.assertTrue(english)
            self.assertEqual(lookup("கீரம்பேர்"), english)
            erode = lookup("Kovilpalayam, Erode")
            self.assertTrue(erode)
            self.assertTrue(all("Erode" in result["name"] for result in erode))
            self.assertTrue(lookup("Kovilpalayam, Salem"))
            self.assertEqual(lookup("keeramper, Chennai"), [])
