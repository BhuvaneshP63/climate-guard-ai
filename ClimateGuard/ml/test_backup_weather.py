from datetime import datetime, timedelta, timezone
import unittest
from unittest.mock import patch
from app import assess_risk_from_coordinates, AssessmentError


class BackupWeatherTests(unittest.TestCase):
    def test_secondary_weather_requires_three_complete_days(self):
        now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
        entries = [
            {"time": (now + timedelta(hours=i)).strftime("%Y-%m-%dT%H:00:00Z"),
             "data": {"instant": {"details": {"air_temperature": 31}},
                      "next_1_hours": {"details": {"precipitation_amount": 1}}}}
            for i in range(80)]
        for series, complete in [(entries, True), (entries[:20], False)]:
            with patch("app.fetch", side_effect=[AssessmentError("primary offline"),
                       {"properties": {"timeseries": series}}, AssessmentError("river offline")]):
                if complete:
                    result = assess_risk_from_coordinates(11, 77)
                    self.assertEqual(result["maxRainfall"], 24)
                    self.assertEqual(result["forecastSource"], "MET Norway")
                else:
                    with self.assertRaises(AssessmentError):
                        assess_risk_from_coordinates(11, 77)
