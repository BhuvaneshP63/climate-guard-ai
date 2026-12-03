"""Tamil Nadu postal localities from GeoNames (CC BY 4.0)."""
import csv
import io
import os
import tempfile
import time
import zipfile
from pathlib import Path
from threading import Lock, Thread

import requests
from settlements import find_settlements
from flask import Blueprint, jsonify, request

place_directory = Blueprint("place_directory", __name__)
SOURCE = "https://download.geonames.org/export/zip/IN.zip"
CACHE = Path(os.environ.get("CLIMATEGUARD_PLACES_CACHE", Path(tempfile.gettempdir()) / "climateguard-in-postal.zip"))
rows = ()
lock = Lock()
next_attempt = 0
loading = False


def parse_directory(content):
    places = set()
    with zipfile.ZipFile(io.BytesIO(content)) as archive, archive.open("IN.txt") as raw:
        for row in csv.reader(io.TextIOWrapper(raw, encoding="utf-8"), delimiter="\t"):
            if len(row) < 11 or row[0] != "IN" or row[3].strip().casefold() != "tamil nadu":
                continue
            try:
                lat, lon = float(row[9]), float(row[10])
            except ValueError:
                continue
            if 8 <= lat <= 13.6 and 76 <= lon <= 80.5 and row[2].strip():
                label = ", ".join(filter(None, (row[2].strip(), row[5].strip(), row[1], "Tamil Nadu")))
                places.add((row[2].strip().casefold(), label, lat, lon))
    if not places:
        raise ValueError("Empty Tamil Nadu directory")
    return tuple(sorted(places))


def load_directory():
    global rows, loading, next_attempt
    try:
        if CACHE.exists():
            try:
                rows = parse_directory(CACHE.read_bytes())
                return
            except (ValueError, OSError, zipfile.BadZipFile, KeyError):
                pass
        response = requests.get(SOURCE, timeout=(5, 30))
        response.raise_for_status()
        rows = parse_directory(response.content)
        with tempfile.NamedTemporaryFile(dir=CACHE.parent, delete=False) as output:
            output.write(response.content)
        os.replace(output.name, CACHE)
    except (requests.RequestException, OSError, ValueError, KeyError, zipfile.BadZipFile):
        pass
    finally:
        with lock:
            loading = False
            next_attempt = time.monotonic() + 60


@place_directory.get("/api/places")
def search_places():
    global loading
    term = request.args.get("q", "").strip().casefold()
    if not 2 <= len(term) <= 120:
        return jsonify(places=[])
    with lock:
        if not rows and not loading and time.monotonic() >= next_attempt:
            loading = True
            Thread(target=load_directory, daemon=True).start()
    villages = find_settlements(term)
    matches = sorted((entry for entry in rows if entry[0].startswith(term)),
                     key=lambda entry: (entry[0] != term, entry[0], entry[1]))
    return jsonify(places=(villages + [dict(name=name, latitude=lat, longitude=lon)
                           for _, name, lat, lon in matches[:20]])[:20])
