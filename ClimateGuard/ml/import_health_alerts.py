"""Import a reviewed full notice snapshot, optionally joining district polygons by name."""
import argparse
from datetime import datetime, timezone, date
import json
import math
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urlsplit


def validate_geometry(shape):
    polygons = shape["coordinates"]
    if shape["type"] == "Polygon":
        polygons = [polygons]
    elif shape["type"] != "MultiPolygon":
        raise ValueError("Use Polygon or MultiPolygon")
    if not polygons or not all(polygons):
        raise ValueError("Missing polygon rings")
    for polygon in polygons:
        for ring in polygon:
            if len(ring) < 4 or ring[0] != ring[-1]:
                raise ValueError("Open or incomplete boundary")
            for x, y in ring:
                if not (math.isfinite(x) and math.isfinite(y) and -180 <= x <= 180 and -90 <= y <= 90):
                    raise ValueError("Invalid longitude or latitude")


def publish(records, boundaries, target):
    for a in records:
        source = urlsplit(a["source"])
        if source.scheme != "https" or not (source.hostname or "").endswith((".gov.in", ".nic.in")):
            raise ValueError("Expected an official government notice URL")
        if not a["title"].strip() or not a["district"].strip() or a["kind"] not in ("containment","district","historical"):
            raise ValueError("Invalid notice")
        if date.fromisoformat(a["from"]) > date.fromisoformat(a["through"]):
            raise ValueError("Notice dates out of order")
        if a["kind"] != "containment" and not a.get("geometry"):
            a["geometry"] = boundaries.get(a["district"].strip().casefold())
        if a.get("geometry"):
            validate_geometry(a["geometry"])
        elif a["kind"] == "containment":
            raise ValueError("Containment notices require the official zone polygon")
    snapshot = dict(checkedAt=datetime.now(timezone.utc).isoformat(), notices=records)
    with NamedTemporaryFile(mode="w", encoding="utf8", dir=target.parent, delete=False) as tmp:
        json.dump(snapshot, tmp)
    os.replace(tmp.name, target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("notices", type=Path)
    parser.add_argument("--districts", type=Path)
    parser.add_argument("--name-field", default="district")
    args = parser.parse_args()
    districts = {}
    if args.districts:
        for feature in json.loads(args.districts.read_text(encoding="utf-8-sig"))["features"]:
            districts[feature["properties"][args.name_field].strip().casefold()] = feature["geometry"]
    target = Path(os.getenv("CLIMATEGUARD_HEALTH_ALERTS") or Path(__file__).with_name("health-alerts.json"))
    publish(json.loads(args.notices.read_text(encoding="utf-8-sig")), districts, target)
