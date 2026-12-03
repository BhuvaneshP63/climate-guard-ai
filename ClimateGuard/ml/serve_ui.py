"""Serve the built ClimateGuard UI and its local APIs together."""
from pathlib import Path

from flask import send_from_directory

from app import app, safe_route, predict

DIST = Path(__file__).resolve().parents[1] / "frontend" / "dist"
app.add_url_rule("/api/safe-route", "ui_safe_route", safe_route)
app.add_url_rule("/api/ml/predict", "ui_predict", predict)


@app.get("/assets/<path:filename>")
def asset(filename):
    return send_from_directory(DIST / "assets", filename)


@app.get("/")
@app.get("/<any(dashboard,map,route,risk,weather,history,settings,help):page>")
def frontend(page="dashboard"):
    return send_from_directory(DIST, "index.html", max_age=0)


if __name__ == "__main__":
    if not (DIST / "index.html").exists():
        raise SystemExit("Build the frontend first with npm.cmd run build.")
    from werkzeug.serving import make_server
    import sys
    import webbrowser

    server = make_server("127.0.0.1", 5188, app, threaded=True)
    if "--open" in sys.argv:
        webbrowser.open("http://127.0.0.1:5188/route")
    print("ClimateGuard is running at http://127.0.0.1:5188/route", flush=True)
    server.serve_forever()
