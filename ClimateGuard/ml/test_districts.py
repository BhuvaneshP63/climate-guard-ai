from datetime import date
import unittest
from districts import boundaries, crossed
from health_alerts import route_notices


class DistrictTests(unittest.TestCase):
    def test_all_districts(self):
        self.assertEqual(38, len(boundaries()))
        for name, area in boundaries().items():
            self.assertIn(name, crossed([area.representative_point().coords[0]]))

    def test_intermediate_and_expired(self):
        line = [[76.9558,11.0168],[78.157,11.664]]
        notice = dict(kind="district", title="Test", district="Erode District",
                      source="https://erode.nic.in", through="2026-12-11")
        notice["from"] = "2026-12-01"
        snapshot = {"notices":[notice, dict(notice, district="Chennai")]}
        names = ["Coimbatore","Salem"]
        self.assertEqual([notice], route_notices(line,names,date(2026,12,11),snapshot))
        self.assertEqual([], route_notices(line,names,date(2026,12,12),snapshot))
