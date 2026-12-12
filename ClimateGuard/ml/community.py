"""Expiring encrypted shares and moderated, explicitly unofficial road reports."""
import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing, contextmanager
from flask import Blueprint, abort, jsonify, request

community = Blueprint("community", __name__, url_prefix="/api/community")


@community.before_request
def limit():
    request.max_content_length = 4096


@community.after_request
def private(response):
    response.headers["Cache-Control"] = "no-store"
    return response


@contextmanager
def store():
    path = os.environ.get("CLIMATEGUARD_COMMUNITY_DB", "community.sqlite3")
    with closing(sqlite3.connect(path, timeout=4)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("""CREATE TABLE IF NOT EXISTS shares (
            id TEXT PRIMARY KEY, owner TEXT, payload TEXT, updated INTEGER, expires INTEGER)""")
        db.execute("""CREATE TABLE IF NOT EXISTS reports (
            id TEXT PRIMARY KEY, road TEXT, district TEXT, kind TEXT,
            status TEXT, created INTEGER, expires INTEGER)""")
        now = int(time.time())
        db.execute("DELETE FROM shares WHERE expires<=? OR updated<?", (now, now-90))
        db.execute("DELETE FROM reports WHERE expires<=?", (now,))
        yield db


def token_hash(value):
    return hashlib.sha256(value.encode()).hexdigest()


def encrypted():
    value = request.get_json().get("payload") if isinstance(request.get_json(), dict) else None
    if not isinstance(value,str) or not re.fullmatch(r"[A-Za-z0-9+/=]{60,768}",value):
        abort(400)
    return value


@community.post("/share")
def begin():
    identifier, owner = secrets.token_urlsafe(24), secrets.token_urlsafe(32)
    now = int(time.time())
    with store() as db:
        if db.execute("SELECT count(*) FROM shares").fetchone()[0]>=500:
            abort(429)
        db.execute("INSERT INTO shares VALUES(?,?,?,?,?)",
                   (identifier,token_hash(owner),encrypted(),now,now+900))
    return jsonify(id=identifier,owner=owner,expires=now+900),201


@community.route("/share/<identifier>",methods=["GET","PUT","DELETE"])
def share(identifier):
    with store() as db:
        row = db.execute("SELECT * FROM shares WHERE id=?", (identifier,)).fetchone()
        if not row:
            abort(404)
        if request.method=="GET":
            return jsonify(payload=row["payload"],updated=row["updated"],expires=row["expires"])
        if not hmac.compare_digest(row["owner"],token_hash(request.headers.get("X-Share-Owner",""))):
            abort(403)
        if request.method=="DELETE":
            db.execute("DELETE FROM shares WHERE id=?", (identifier,))
        else:
            db.execute("UPDATE shares SET payload=?, updated=? WHERE id=?",
                       (encrypted(),int(time.time()),identifier))
    return "",204


def admin():
    secret=os.environ.get("CLIMATEGUARD_ADMIN_TOKEN","")
    if len(secret)<32:
        abort(503)
    if not hmac.compare_digest(("Bearer "+secret).encode(),request.headers.get("Authorization","").encode()):
        abort(403)


@community.route("/reports", methods=["GET","POST"])
def reports():
    if request.method=="GET":
        review=request.args.get("review")=="1"
        if review:
            admin()
        with store() as db:
            rows=db.execute("SELECT * FROM reports WHERE status='published' OR ? ORDER BY created DESC LIMIT 300",
                            (review,)).fetchall()
            return jsonify([dict(r) for r in rows])
    data=request.get_json()
    if not isinstance(data,dict) or data.get("kind") not in ("flood","blocked","reopened"):
        abort(400)
    if any(not isinstance(data.get(k),str) or not 2<=len(data[k].strip())<=90
           or re.search(r"https?://|@|\d{7,}",data[k]) for k in ("road","district")):
        abort(400)
    road,district,kind=data["road"].strip(),data["district"].strip(),data["kind"]
    now=int(time.time())
    with store() as db:
        if db.execute("SELECT count(*) FROM reports").fetchone()[0]>=300:
            abort(429)
        if db.execute("SELECT 1 FROM reports WHERE road=? AND district=? AND kind=? AND created>?",
                      (road,district,kind,now-600)).fetchone():
            abort(409)
        db.execute("INSERT INTO reports VALUES(?,?,?,?,?,?,?)",
                   (secrets.token_hex(12),road,district,kind,"pending",now,now+21600))
    return jsonify(status="pending"),201


@community.post("/reports/<identifier>/<action>")
def moderate(identifier,action):
    admin()
    with store() as db:
        if action=="publish":
            result=db.execute("UPDATE reports SET status='published' WHERE id=?", (identifier,))
        elif action=="remove":
            result=db.execute("DELETE FROM reports WHERE id=?", (identifier,))
        else:
            abort(400)
        if not result.rowcount:
            abort(404)
    return "",204


def district_summary(notices):
    from districts import boundaries, canonical
    from health_alerts import route_notices
    from shapely import make_valid
    from shapely.geometry import shape
    from shapely.errors import GEOSException

    regions = boundaries()
    rows = {key: {} for key in regions}
    for item in notices:
        try:
            if item["kind"] not in ("health", "district", "containment", "road", "flood"):
                continue
            geometry = item.get("geometry")
            if geometry:
                if geometry["type"] not in ("Polygon", "MultiPolygon"):
                    continue
                area = make_valid(shape(geometry))
                if area.is_empty or area.area <= 0:
                    continue
                names = [key for key, region in regions.items() if region.intersects(area)]
                point = area.representative_point()
                line = [(point.x, point.y)]
            else:
                names = [canonical(item["district"])]
                line = []
            if not any(name in rows for name in names):
                continue
            valid = route_notices(line, [item["district"]], snapshot={"notices":[item]})
            if not valid:
                continue
            notice = valid[0]
            notice.pop("geometry",None)
            for key in names:
                if key in rows:
                    rows[key][(notice["source"],notice["kind"],notice["title"])] = notice
        except (ValueError, TypeError, AttributeError, KeyError, IndexError, GEOSException):
            continue
    return [{"name":key.title(),"notices":list(rows[key].values())} for key in sorted(rows)]


@community.get("/districts")
def districts_status():
    from live_health import refresh
    from health_alerts import read_snapshot
    live, local = refresh(), read_snapshot()
    return jsonify(status=live["status"], source=live["source"],
                   checkedAt=live["checkedAt"], lastSuccessAt=live["lastSuccessAt"],
                   snapshotAt=local.get("checkedAt"),
                   districts=district_summary(live["notices"]+local["notices"]))
