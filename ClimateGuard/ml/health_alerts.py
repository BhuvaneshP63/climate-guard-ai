"""Local snapshot of dated health notices. All geometry uses GeoJSON lon/lat."""
import json
import re
import os
from districts import canonical, crossed
from datetime import date, datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urlparse


def cross(a, b, c):
    return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])


def on_edge(a, b, p):
    return (abs(cross(a, b, p)) < 1e-12
            and min(a[0], b[0]) <= p[0] <= max(a[0], b[0])
            and min(a[1], b[1]) <= p[1] <= max(a[1], b[1]))


def intersects(a, b, c, d):
    return (any((on_edge(a,b,c), on_edge(a,b,d), on_edge(c,d,a), on_edge(c,d,b)))
            or (cross(a,b,c)*cross(a,b,d) < 0 and cross(c,d,a)*cross(c,d,b) < 0))


def inside(point, ring):
    x, y = point
    return sum((a[1] > y) != (b[1] > y)
               and x < a[0] + (y-a[1])*(b[0]-a[0])/(b[1]-a[1])
               for a,b in zip(ring,ring[1:])) % 2 == 1


def touches(line, polygon):
    if inside(line[0], polygon[0]) and not any(inside(line[0], h) for h in polygon[1:]):
        return True
    return any(intersects(a,b,c,d) for ring in polygon for c,d in zip(ring,ring[1:])
               for a,b in zip(line,line[1:]))


def read_snapshot():
    path = Path(os.getenv("CLIMATEGUARD_HEALTH_ALERTS") or Path(__file__).with_name("health-alerts.json"))
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        if isinstance(data, list):
            return {"checkedAt": None, "notices": data}
        if isinstance(data.get("notices"), list):
            return data
    except (OSError, ValueError, AttributeError):
        pass
    return {"checkedAt": None, "notices": []}


def road_message(title):
    # Classify only unambiguous wording in the bulletin, never infer segment access.
    if re.search(r"(?i)\b(not|no|may|likely|expected|possible|planned|could|will|if|forecast|scheduled|tomorrow|might|risk)\b|இல்லை|வாய்ப்பு|படலாம்|ப்படும்|திட்டம்|நாளை",title):
        return "notice"
    closed = bool(re.search(r"(?i)\b(closed|blocked|impassable)\b|மூடப்பட்டது|மூடப்பட்டுள்ளது|தடை விதிக்கப்பட்டது",title))
    reopened = bool(re.search(r"(?i)\breopened\b|மீண்டும் திறக்கப்பட்டது|மீண்டும் திறக்கப்பட்டுள்ளது",title))
    return "notice" if closed == reopened else "closure" if closed else "reopening"


def route_notices(line, names, today=None, snapshot=None):
    today = today or datetime.now(timezone(timedelta(hours=5, minutes=30))).date()
    snapshot = read_snapshot() if snapshot is None else snapshot
    matches = []
    labels = {canonical(part) for name in names for part in name.split(",")}
    labels.update(crossed(line))
    for alert in snapshot["notices"]:
        try:
            url = urlparse(alert["source"])
            if url.scheme != "https" or not (url.hostname or "").endswith((".gov.in", ".nic.in")):
                continue
            start, end = (date.fromisoformat(alert[k]) for k in ("from", "through"))
            kind = alert["kind"]
            if kind not in ("containment", "district", "historical", "health", "flood", "road") or (kind not in ("health", "flood", "road") and today < start):
                continue
            if kind in ("health", "flood", "road"):
                now = datetime.now(timezone.utc)
                if not datetime.fromisoformat(alert["startsAt"]) <= now <= datetime.fromisoformat(alert["expiresAt"]):
                    continue
            if kind not in ("historical", "health", "flood", "road") and today > end:
                continue
            geometry = alert.get("geometry")
            if geometry:
                polygons = geometry["coordinates"]
                if geometry["type"] == "Polygon":
                    polygons = [polygons]
                elif geometry["type"] != "MultiPolygon":
                    continue
                if not any(touches(line, polygon) for polygon in polygons):
                    continue
            elif kind == "containment" or canonical(alert["district"]) not in labels:
                continue
            notice = {k: alert[k] for k in ("kind","title","district","from","through","source")}
            if kind in ("health", "flood", "road"):
                notice.update(issuedAt=alert.get("issuedAt", alert["startsAt"]), startsAt=alert["startsAt"], expiresAt=alert["expiresAt"])
            if kind == "road":
                notice["roadMessage"] = road_message(notice["title"])
                notice["scope"] = "area" if geometry else "district"
            if kind == "containment":
                notice["geometry"] = geometry
            matches.append(notice)
        except (ValueError, KeyError, TypeError, IndexError, AttributeError):
            continue
    return matches
