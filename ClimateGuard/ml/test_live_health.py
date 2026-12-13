import unittest
from unittest.mock import patch
from xml.etree.ElementTree import fromstring
import live_health
from health_alerts import route_notices


class LiveHealthTest(unittest.TestCase):
    def setUp(self):
        live_health._cache = None
        live_health._until = 0
        self.addCleanup(self.setUpCache)

    def setUpCache(self):
        live_health._cache = None
        live_health._until = 0

    def test_public_health_polygon_and_cancellation(self):
        feed = fromstring("<rss><channel><item><title>Dengue outbreak</title><link>https://sachet.ndma.gov.in/a</link></item></channel></rss>")
        alert = fromstring("""<alert><identifier>A</identifier><status>Actual</status><scope>Public</scope>
            <msgType>Alert</msgType><sent>2020-01-01T00:00:00Z</sent><info><event>Dengue outbreak</event>
            <expires>2099-01-01T00:00:00Z</expires><area><areaDesc>Test area</areaDesc>
            <polygon>11,77 11,78 12,78 12,77 11,77</polygon></area></info></alert>""")
        with patch.object(live_health, "xml", side_effect=[feed,alert]):
            result = live_health.refresh()
        self.assertEqual(result["status"], "checked")
        self.assertEqual(route_notices([[76,11.5],[79,11.5]], [], snapshot=result)[0]["kind"], "health")
        live_health._until = 0
        with patch.object(live_health, "xml", side_effect=ValueError("offline")):
            cached = live_health.refresh()
        self.assertEqual(cached["status"], "cached")
        self.assertEqual(cached["lastSuccessAt"], result["lastSuccessAt"])
        self.assertEqual(cached["notices"], result["notices"])
        live_health._until = 0
        feed.find("channel").append(fromstring("<item><title>Cancellation</title><link>https://sachet.ndma.gov.in/c</link></item>"))
        cancel = fromstring("<alert><status>Actual</status><scope>Public</scope><msgType>Cancel</msgType><references>sender,A,date</references></alert>")
        with patch.object(live_health, "xml", side_effect=lambda u:{live_health.FEED:feed,"https://sachet.ndma.gov.in/a":alert,"https://sachet.ndma.gov.in/c":cancel}[u]):
            self.assertEqual(live_health.refresh()["notices"], [])

    def test_road_bulletin_is_not_a_verified_route_closure(self):
        url = "https://sachet.ndma.gov.in/test"
        feed = fromstring(f"<rss><channel><item><title>Highway closure</title><link>{url}</link></item></channel></rss>")
        alert = fromstring("""<alert><identifier>B</identifier><status>Actual</status><scope>Public</scope>
            <msgType>Alert</msgType><sent>2020-01-01T00:00:00Z</sent><info><event>Flood</event>
            <headline>Highway closed near bridge</headline><expires>2099-01-01T00:00:00Z</expires>
            <area><areaDesc>Coimbatore</areaDesc></area></info></alert>""")
        with patch.object(live_health, "xml", side_effect=[feed,alert]):
            data = live_health.refresh()
        matches = route_notices([[76.9558,11.0168],[77.001,11.079]], [], snapshot=data)
        self.assertEqual([a["kind"] for a in matches], ["flood","road"])
        self.assertEqual(matches[1]["scope"], "district")
        self.assertEqual(matches[1]["source"], url)
        self.assertFalse(route_notices([[80.27,13.08],[80.26,13.07]], [], snapshot=data))

    def test_unavailable(self):
        with patch.object(live_health, "xml", side_effect=ValueError("offline")):
            self.assertEqual(live_health.refresh()["status"], "unavailable")

    def test_official_html_listing(self):
        html = '<html><a href="/cap_public_website/FetchXMLFile?identifier=123">Dengue outbreak</a></html>'
        with patch.object(live_health.requests, "get") as get:
            get.return_value.status_code = 200
            get.return_value.content = html.encode()
            get.return_value.text = html
            item = live_health.xml(live_health.FEED).find("./channel/item")
        self.assertEqual(item.findtext("title"), "Dengue outbreak")
        self.assertTrue(item.findtext("link").startswith("https://sachet.ndma.gov.in/"))

    def test_crossings_and_advisories_survive_bad_record(self):
        from datetime import date
        record = dict(title="Test notice", district="Test district", source="https://sachet.ndma.gov.in/",
                      through="2026-12-03", **{"from":"2026-12-02"})
        zone = dict(record, kind="containment", geometry={"type":"Polygon",
                    "coordinates":[[[77,11],[78,11],[78,12],[77,12],[77,11]]]})
        district = dict(record, kind="district")
        snapshot = {"notices":[zone, {}, district]}
        line = [[76,11.5],[79,11.5]]
        matches = route_notices(line, ["Test district"], date(2026,12,3), snapshot)
        self.assertEqual([item["kind"] for item in matches], ["containment","district"])
        self.assertEqual(route_notices(line, [], date(2026,12,4), snapshot), [])

    def test_flood_evidence_matches_only_intersecting_route(self):
        cap = fromstring('<alert><status>Actual</status><scope>Public</scope><msgType>Alert</msgType><identifier>fixture</identifier><sent>2020-01-01T00:00:00Z</sent><info><event>Flash flood</event><expires>2099-01-01T00:00:00Z</expires><area><areaDesc>Test area</areaDesc><polygon>11,77 11,78 12,78 12,77 11,77</polygon></area></info></alert>')
        with patch.object(live_health, "xml", return_value=cap):
            _, notices = live_health.read_alert("https://sachet.ndma.gov.in/example")
        snapshot = {"notices":notices}
        match = route_notices([[76,11.5],[79,11.5]], [], snapshot=snapshot)
        self.assertEqual(match[0]["kind"], "flood")
        self.assertEqual(match[0]["issuedAt"], "2020-01-01T00:00:00Z")
        self.assertEqual(route_notices([[76,10],[79,10]], [], snapshot=snapshot), [])

    def test_partial_feed_keeps_valid_tamil_notices(self):
        feed = fromstring("<rss><channel><item><title>டெங்கு</title><link>/a</link></item><item><title>Flood</title><link>/b</link></item></channel></rss>")
        alert = fromstring("<alert><identifier>T</identifier><status>Actual</status><scope>Public</scope><msgType>Alert</msgType><sent>2020-01-01T00:00:00Z</sent><info><event>Warning</event><headline>டெங்கு</headline><expires>2099-01-01T00:00:00Z</expires><area><areaDesc>Coimbatore</areaDesc></area></info></alert>")
        def read(url):
            if url.endswith("/b"):
                raise ValueError("bad XML")
            return feed if url==live_health.FEED else alert
        with patch.object(live_health,"xml",side_effect=read):
            result=live_health.refresh()
        self.assertEqual(result["status"],"partial")
        self.assertIsNone(result["lastSuccessAt"])
        self.assertEqual([item["kind"] for item in result["notices"]],["health"])

    def test_road_wording(self):
        from health_alerts import road_message
        for title in ("Bridge not reopened", "Road may be closed", "Highway closed and reopened", "Reopening planned"):
            self.assertEqual(road_message(title),"notice")
        self.assertEqual(road_message("Road closed"),"closure")
        self.assertEqual(road_message("NH 44 reopened"),"reopening")
        self.assertEqual(road_message("சாலை மீண்டும் திறக்கப்பட்டது"),"reopening")
