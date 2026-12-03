# ClimateGuard

ClimateGuard compares driving routes using three-day weather forecasts. Spring Boot serves the public API. A Flask assessment service geocodes locations with Open-Meteo, requests driving alternatives from OSRM, and evaluates forecast checkpoints along each route.

## Run locally

Requires Java 17+, Maven, Python 3.10+, and network access to the providers. From the repository root, run the assessment service in one terminal:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r ml/requirements.txt
.\.venv\Scripts\python ml/app.py
```

Start the gateway in a second terminal:

```powershell
mvn -f backend/pom.xml spring-boot:run
```

The gateway listens on port 8081 and calls Flask on port 5000. Override the Spring property `climateguard.assessment-url` when hosting the services separately.

## Try the API

```powershell
Invoke-RestMethod 'http://localhost:8081/api/ml/predict?city=Coimbatore'
Invoke-RestMethod 'http://localhost:8081/api/safe-route?start=Coimbatore&destination=Tiruppur'
```

## How route comparison works

Each route contributes up to five samples spaced by geometry vertex index. Shared checkpoint coordinates are fetched once per comparison, with up to four concurrent assessments per request. Each point receives a heuristic score based on peak daily rainfall, available river discharge, and apparent temperature. Missing river data is exposed as null and flood scoring then uses rainfall alone.

Only routes with weather at every sampled checkpoint enter the ranking. The final score combines mean checkpoint climate score (70%), normalized distance (20%), and normalized duration (10%). Normalization uses the eligible alternatives for that request. Lower scores rank first. Inspect `assessedCheckpoints`, `sampledCheckpoints`, and `riskPoints` for coverage. If all alternatives lack coverage, `safestRoute` is null.

These thresholds are project heuristics. The scores describe sampled forecast conditions and have no calibrated probability interpretation. Road closures and street-level inundation are outside the model.

## Verify

```powershell
.\.venv\Scripts\python -m unittest discover -s ml -v
mvn -f backend/pom.xml test
```

The Flask tests use provider fixtures, so they can run offline.

## Start the React dashboard

Run the Python and Maven commands above from this ClimateGuard folder. In a third terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite. The development proxy sends the existing location dashboard requests to Flask and route comparisons to the Spring gateway. The dashboard's current risk view uses development estimates. The route comparison uses provider forecasts. A deployed frontend needs equivalent reverse-proxy rules or a configured VITE_API_BASE_URL.

Place search also uses the GeoNames India postal directory (https://www.geonames.org/, CC BY 4.0). The first search starts a background download and subsequent searches use the cached archive. Postal points can be approximate and coverage varies.

Village and habitation suggestions use a bundled snapshot from the [Tamil Nadu Local Administration Explorer](https://github.com/canabady2026/tn-local-admin-explorer). The Flask service reads the compressed directory locally. Search by an English prefix or an available Tamil name. Add a comma and a district or taluk to narrow common names. Village coordinates are boundary centroids and habitation records use mapped points. The dataset can omit newly named and unmapped localities.
### Public-health notice updates

From the ml directory, import a reviewed full snapshot with:

    python import_health_alerts.py notices.json --districts tn-districts.geojson --name-field district

Supply a JSON array of notices. The notices array in health-alerts.json illustrates the format. Each record needs kind (historical, district or containment), title, district, from and through (inclusive ISO dates), and the original official HTTPS source URL. Verify active dates against the issuing order. Weekly disease reports use historical and their reporting period. Containment records require the published WGS84 GeoJSON boundary. For district notices the importer joins a district polygon by name using the indicated GeoJSON property. Provide Tamil Nadu district boundaries in WGS84. Without a matching polygon only names in the endpoints are checked. The import replaces the previous snapshot atomically and records the review/import time. Keep still-valid notices in the new snapshot. The timestamp describes the imported records, not statewide coverage.
