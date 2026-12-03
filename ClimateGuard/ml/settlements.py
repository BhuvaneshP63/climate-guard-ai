"""Search the bundled Tamil Nadu village and habitation coordinates."""
import gzip
import json
import unicodedata
from bisect import bisect_left
from functools import lru_cache
from pathlib import Path


def normalize(value):
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())


@lru_cache(maxsize=1)
def directory():
    with gzip.open(Path(__file__).with_name("tamil-nadu-settlements.json.gz"),
                   "rt", encoding="utf-8") as source:
        records = json.load(source)
    entries = sorted((key, index) for index, row in enumerate(records)
                     for key in {normalize(row[0]), normalize(row[1])} if key)
    return records, entries


def find_settlements(query, limit=20):
    name, _, area = normalize(query).partition(",")
    name, area = name.strip(), area.strip()
    if not name:
        return []
    records, entries = directory()
    start = bisect_left(entries, (name, -1))
    matches = []
    seen = set()
    for index in range(start, len(entries)):
        key, row_id = entries[index]
        if not key.startswith(name):
            break
        english, tamil, district, taluk, lat, lon = records[row_id]
        if area and area not in normalize(f"{taluk}, {district}"):
            continue
        if row_id in seen:
            continue
        seen.add(row_id)
        label = ", ".join(dict.fromkeys(part for part in
                         (english, taluk, district, "Tamil Nadu") if part))
        matches.append(dict(name=label, latitude=lat, longitude=lon, tamilName=tamil))
        if len(matches) == limit:
            break
    return matches
