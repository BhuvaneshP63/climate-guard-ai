"""Build approximate district lookup from the 2023 LGD district extract.
Source https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/districts
Extract LGD_Districts.geojsonl.7z then run python build_districts.py LGD_Districts.geojsonl.
Only for advisory discovery. Never infer road closures or containment boundaries.
"""
import gzip
import json
from pathlib import Path
import sys
from shapely import from_geojson, to_geojson, make_valid


def build(path):
    districts = {}
    with open(path, encoding="utf8") as src:
        for row in src:
            feature = json.loads(row)
            props = feature["properties"]
            if props["state_lgd"] != 33:
                continue
            geometry = make_valid(from_geojson(json.dumps(feature["geometry"]))).simplify(.002)
            districts[props["Dist"]] = json.loads(to_geojson(geometry), parse_float=lambda x: round(float(x), 4))
    if len(districts) != 38:
        raise ValueError("Expected 38 Tamil Nadu districts")
    data = json.dumps(districts, separators=(",", ":")).encode()
    Path(__file__).with_name("tn-districts.json.gz").write_bytes(gzip.compress(data, mtime=0))


if __name__ == "__main__":
    build(sys.argv[1])
