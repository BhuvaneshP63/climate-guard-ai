"""Approximate district intersections for district-wide advisories only."""
from functools import lru_cache
import gzip
import json
from pathlib import Path
from shapely import LineString, Point, make_valid, prepare
from shapely.geometry import shape

ALIASES = {"tuticorin":"thoothukudi", "the nilgiris":"nilgiris",
           "kanniyakumari":"kanyakumari", "thiruvallur":"tiruvallur",
           "thiruvarur":"tiruvarur", "tirupathur":"tirupattur",
           "trichy":"tiruchirappalli", "kancheepuram":"kanchipuram",
           "viluppuram":"villupuram", "tirupur":"tiruppur"}


def canonical(name):
    label = name.strip().casefold().removesuffix(" district")
    return ALIASES.get(label, label)


@lru_cache(maxsize=1)
def boundaries():
    with gzip.open(Path(__file__).with_name("tn-districts.json.gz"), "rt") as src:
        data = json.load(src)
    result = {}
    for name, geometry in data.items():
        region = make_valid(shape(geometry))
        prepare(region)
        result[canonical(name)] = region
    return result


def crossed(line):
    if not line:
        return set()
    route = LineString(line) if len(line) > 1 else Point(line[0])
    return {name for name, region in boundaries().items() if region.intersects(route)}
