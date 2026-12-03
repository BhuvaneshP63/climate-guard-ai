# ClimateGuard

ClimateGuard helps someone travelling in Tamil Nadu answer a practical question: **which available route fits my journey, and what weather or public-health information should I know before leaving?** Enter two places to see a road route, estimated travel time, heat and flood forecasts, and public-health notices that match the available records. You can try the planner with two typed locations before sharing your device location.

## Try your first journey

1. Open **Safe Route**. Choose **Car**, **Bike** (motorcycle), **Cycle** (bicycle), or **Walk**.
2. Enter **Coimbatore** as the starting location and **Saravanampatti** as the destination. Pick the matching suggestions. For villages with similar names, include the district or taluk.
3. Select **Show Route**. The map draws the road path. Green marks the mapped road start, blue dots mark forecast checkpoints, and red marks the destination.
4. Read the route summary above the map. Compare travel time, distance, forecast coverage and advisories. When the routing provider returns alternatives, select one to inspect its own results.
5. For guidance from your device, choose **Use my current location**, allow browser location access, and start navigation. The app uses updated device readings and available turn instructions for voice guidance. A wide accuracy circle means the device can only estimate your position. Pin the start manually to plan from a particular entrance or road.

You can also pin a destination, add intermediate stops or reverse the journey. A village search result may point to the centre of the village. Zoom in before choosing a specific pickup point.

## Run on Windows

Install **Git**, **Python 3.10 or later**, and a current **Node.js LTS** with npm (Node 22.12+ on the 22.x line). Use an internet connection for the first installation and live provider requests. The Windows launcher serves the dashboard and Python API together.

**First time:** open PowerShell in the directory where you want to keep the project.

```powershell
git clone https://github.com/BhuvaneshP63/climate-guard-ai.git
cd climate-guard-ai
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r ClimateGuard/ml/requirements.txt
npm.cmd --prefix ClimateGuard/frontend ci
```

**Start the app:** from the repository root, run the following in PowerShell. The first line makes the launcher use the Python installation where you installed the dependencies.

```powershell
$env:Path = "$PWD\.venv\Scripts;" + $env:Path
.\Start-ClimateGuard.cmd
```

The launcher builds the frontend and opens **[Safe Route](http://127.0.0.1:5188/route)**. Keep that terminal open while using the app. Press **Ctrl+C** there to stop it. In a new PowerShell session, repeat the two start commands. If Python already has the required packages installed globally, you can double-click the launcher.

## Optional map and routing keys

| Feature | How to configure it |
| --- | --- |
| Motorcycle routing backup | The Windows launcher can prompt for a **Stadia Maps** key. Paste it at the hidden prompt, or press Enter to skip. A key entered there is stored encrypted for the Windows user under `%LOCALAPPDATA%\ClimateGuard`. The backend also accepts `CLIMATEGUARD_STADIA_API_KEY` from the environment. |
| Google map layers | Create `ClimateGuard/frontend/.env.local` with `VITE_GOOGLE_MAPS_API_KEY=YOUR_BROWSER_KEY` and rebuild using the launcher. Restrict the browser key to the required APIs and the website you use, such as `http://127.0.0.1:5188/*`. Traffic, satellite imagery and Street View depend on provider access and local coverage. |

The default map uses Leaflet and OpenStreetMap. A map layer supplies the background you see. A routing provider separately calculates the path for the selected travel mode. Traffic colours can appear even when a motorcycle directions provider is unavailable. Keep real keys out of Git.

## Explore the app

| Page | What you can do |
| --- | --- |
| Dashboard | Choose a place on the map and review its forecast alerts. |
| Weather | Look up weather for the selected location. |
| Risk Prediction | Inspect location-based climate risk and the forecast behind it. |
| Safe Route | Search, pin points, compare routes, read public-health advisories and start in-app guidance. |
| History, Settings and Help | Review recent activity, adjust available preferences and find help with the interface. |

## Understand the results

**Public health.** ClimateGuard checks the NDMA Sachet feed and a locally imported snapshot of official notices. A dated containment notice with a mapped boundary can be compared with the road geometry. District notices are shown as district advisories. If a district boundary is missing, matching may rely on endpoint names and miss districts in the middle of a journey. Check each notice's source, dates and last update. “No matching advisory” describes the records checked. Incomplete coverage leaves local containment status uncertain.

**Heat and flood.** The service samples up to five points along each route and looks at a three-day forecast. It uses apparent temperature, rainfall and available river discharge. If river data is missing, flood scoring relies on rainfall. The coverage count tells you how many sampled points had assessments. These estimates cannot confirm whether a specific street is flooded.

**Route comparison.** Among eligible routes, the planner prioritizes fewer known containment-zone crossings. It then uses a score combining checkpoint climate conditions (70%), relative distance (20%) and relative duration (10%). Lower scores rank ahead within that comparison. The forecast score shown on the page measures weather conditions. A score of 50/100 does not mean a 50% chance of infection or flooding.

**Place search.** Suggestions combine a bundled Tamil Nadu village and habitation directory with other location sources. Search by English prefix or an available Tamil name. Coverage and spelling vary. The pin option lets you select a point even when a name is missing.

## How the project fits together

| Location | Role |
| --- | --- |
| `Start-ClimateGuard.cmd` | Windows entry point. Builds the interface and launches the local server. |
| `ClimateGuard/frontend/` | React and Vite interface, map controls, place search and browser voice guidance. |
| `ClimateGuard/ml/` | Python and Flask service for place lookup, routing, forecast scoring and health alerts. Despite the folder name, the documented route score uses rules and weighted measurements. |
| `ClimateGuard/backend/` | Spring Boot gateway for a separate development setup. The Windows launcher can run without Java or Maven. |
| Root `backend/` and `ml/` | Earlier service layout. The current Windows application uses the corresponding folders **inside** `ClimateGuard/`. |

OSRM and Valhalla provide road directions depending on mode. Stadia can back up motorcycle routing. Open-Meteo supplies forecast data. Health records include official source links. The settlement snapshot comes from the [Tamil Nadu Local Administration Explorer](https://github.com/canabady2026/tn-local-admin-explorer). Postal lookup uses [GeoNames](https://www.geonames.org/) (CC BY 4.0). See the [service guide](ClimateGuard/README.md) for the separate gateway setup and health-notice import format.

## Troubleshooting

| What you see | What to check |
| --- | --- |
| Browser says connection refused | Start the launcher, wait for the build to finish and leave its terminal open. Use port **5188** for the packaged local app. |
| Changes do not appear | Stop the old server and run the root launcher again. It rebuilds from `ClimateGuard/frontend`. |
| Python reports a missing module | Repeat the dependency installation and start commands above in the same PowerShell window. |
| GPS looks inaccurate or guidance pauses | Check browser location permission and the accuracy shown on screen. A pinned start helps with planning. Live guidance still needs a sufficiently accurate device reading near the route. |
| Bike route fails while the map loads | Read the provider message. Check the backend's Stadia key if the fallback is unavailable. For an unroutable stop, move its pin to a nearby accessible road and try again. |
| Public-health or weather data is missing | Check the displayed update time and coverage. Provider outages and missing local boundaries can leave the route assessment incomplete. |

## Check an installation

From the repository root:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s ClimateGuard/ml -v
npm.cmd --prefix ClimateGuard/frontend run build
```

With the launcher running, open the example journey above to check live provider access. Automated tests use fixtures for provider behaviour, so a passing test suite and a live routing check answer different questions.

## Host on Render

In Render, create a Blueprint from this repository and choose the free service in `render.yaml`. The Docker build bundles the React interface with the Flask service. Render supplies the HTTPS address and port. For the motorcycle backup, set `CLIMATEGUARD_STADIA_API_KEY` as a secret in the service environment and redeploy. The default public build uses OpenStreetMap. Open `/route` on the deployed address to test location permission and navigation on a phone.
