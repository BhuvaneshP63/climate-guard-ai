"""Read NDMA public CAP health alerts without sending route or GPS data."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import re
from html.parser import HTMLParser
from threading import Lock
from time import monotonic
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET

import requests

FEED = "https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml"
HEALTH = re.compile(r"outbreak|epidemic|pandemic|containment|cholera|dengue|measles|nipah|influenza|covid|public health|chickenpox|டெங்கு|காலரா|தொற்றுநோய்|பறவைக் காய்ச்சல்|நிபா|கட்டுப்பாட்டு பகுதி", re.I)
FLOOD_EVENT = re.compile(r"\bflood(?:ing|s)?\b|inundation|waterlogging|வெள்ளம்|வெள்ளப்|நீர் தேக்கம்", re.I)
ROAD_EVENT = re.compile(
    r"\b(?:roads?|highways?|bridges?)\b.{0,65}\b(?:closed|closures?|blocked|reopened|reopening|impassable)\b"
    r"|\b(?:closure|reopening|blocking) of (?:the )?(?:road|highway|bridge)\b"
    r"|சாலை.{0,40}(?:மூட|தடை|திறக்க)", re.I)
ROAD_EVENT = re.compile(ROAD_EVENT.pattern + r"|(?:சாலை|பாலம்|நெடுஞ்சாலை).{0,60}(?:மூட|தடை|திறக்க|திறப்பு)|(?:NH|SH)[ -]?[0-9]+.{0,45}(?:closed|reopened|blocked)",re.I)
_lock = Lock()
_cache = None
_until = 0


class SachetFeedPage(HTMLParser):
    """Read the official feed's HTML representation when RSS is rendered upstream."""
    def __init__(self):
        super().__init__()
        self.channel = ET.Element("channel")
        self.title = None

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            href = urljoin(FEED, dict(attrs).get("href") or "")
            parsed = urlsplit(href)
            if (parsed.scheme == "https" and parsed.hostname == "sachet.ndma.gov.in"
                    and parsed.path == "/cap_public_website/FetchXMLFile" and parsed.query.startswith("identifier=")):
                item = ET.SubElement(self.channel, "item")
                ET.SubElement(item, "link").text = href
                self.title = ET.SubElement(item, "title")
                self.title.text = ""

    def handle_data(self, data):
        if self.title is not None:
            self.title.text += data

    def handle_endtag(self, tag):
        if tag == "a":
            self.title = None


def xml(url):
    if urlsplit(url).hostname != "sachet.ndma.gov.in" or urlsplit(url).scheme != "https":
        raise ValueError("Unexpected alert host")
    response = requests.get(url, timeout=12, allow_redirects=False)
    if response.status_code != 200:
        raise ValueError("Source unavailable")
    if url == FEED and response.content.lstrip().lower().startswith((b"<html", b"<!doctype html")):
        page = SachetFeedPage()
        page.feed(response.text)
        if not len(page.channel):
            raise ValueError("Unrecognized or empty alert listing")
        root = ET.Element("rss")
        root.append(page.channel)
        return root
    root = ET.fromstring(response.content)
    for node in root.iter():
        node.tag = node.tag.split("}")[-1]
    return root


def timestamp(value):
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError("Missing time zone")
    return parsed


def read_alert(url):
    doc = xml(url)
    if doc.tag != "alert":
        raise ValueError("Missing CAP document")
    retired = set()
    notices = []
    if doc.findtext("status") != "Actual" or doc.findtext("scope") != "Public":
        return retired, notices
    if doc.findtext("msgType") in ("Cancel", "Update"):
        retired.update(ref.split(",")[1] for ref in doc.findtext("references","").split() if ref.count(",")==2)
    if doc.findtext("msgType") not in ("Alert","Update"):
        return retired, notices
    for info in doc.findall("info"):
        event = info.findtext("event","")
        headline = info.findtext("headline") or event
        summary = event + " " + headline
        kinds = [kind for kind, pattern in (("health", HEALTH), ("flood", FLOOD_EVENT), ("road", ROAD_EVENT)) if pattern.search(summary)]
        if not kinds:
            continue
        start = info.findtext("effective") or doc.findtext("sent")
        end = info.findtext("expires")
        if not start or not end:
            continue
        for area in info.findall("area"):
            polygons = []
            for node in area.findall("polygon"):
                ring = []
                for pair in (node.text or "").split():
                    lat, lon = map(float,pair.split(","))
                    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                        raise ValueError("Invalid polygon")
                    ring.append([lon,lat])
                if len(ring)>=4 and ring[0]==ring[-1]:
                    polygons.append([ring])
            geometry = dict(type="MultiPolygon",coordinates=polygons) if polygons else None
            label = area.findtext("areaDesc","").strip()
            for category in kinds:
                notices.append(dict(identifier=doc.findtext("identifier"), kind=category, issuedAt=doc.findtext("sent") or start,
                                title=headline, district=label,
                                geometry=geometry, source=url, startsAt=start, expiresAt=end,
                                **{"from":timestamp(start).date().isoformat(),
                                   "through":timestamp(end).date().isoformat()}))
    return retired, notices


def refresh():
    global _cache, _until
    with _lock:
        if _cache and monotonic() < _until:
            return _cache
        checked = datetime.now(timezone.utc).isoformat()
        notices, retired = [], set()
        try:
            feed = xml(FEED)
            if feed.find("channel") is None:
                raise ValueError("Invalid RSS")
            links = []
            for item in feed.findall("./channel/item"):
                summary = " ".join(item.findtext(k,"") for k in ("title","description","category"))
                if HEALTH.search(summary) or FLOOD_EVENT.search(summary) or ROAD_EVENT.search(summary) or re.search(r"cancel|update", item.findtext("title",""), re.I):
                    links.append(urljoin(FEED,item.findtext("link","")))
            links = list(dict.fromkeys(links))
            if len(links)>80:
                raise ValueError("Feed exceeds processing window")
            failures = 0
            with ThreadPoolExecutor(max_workers=6) as pool:
                jobs = [pool.submit(read_alert, link) for link in links]
                for job in jobs:
                    try:
                        removed, records = job.result()
                    except (requests.RequestException, ET.ParseError, ValueError, TypeError):
                        failures += 1
                        continue
                    retired.update(removed)
                    notices.extend(records)
            if failures and failures == len(links):
                raise ValueError("All bulletin requests failed")
            status = "partial" if failures else "checked"
            last_success = ((_cache or {}).get("lastSuccessAt") if failures
                            else datetime.now(timezone.utc).isoformat())
        except (requests.RequestException, ET.ParseError, ValueError, TypeError):
            status = "unavailable"
            last_success = (_cache or {}).get("lastSuccessAt")
            notices = []
            if last_success and (datetime.now(timezone.utc) - timestamp(last_success)).total_seconds() <= 1800:
                status = "cached"
                notices = _cache["notices"]
        _cache = dict(status=status, checkedAt=checked, lastSuccessAt=last_success, source=FEED,
                      notices=[a for a in notices if a["identifier"] not in retired])
        _until = monotonic() + (300 if status=="checked" else 45)
        return _cache
