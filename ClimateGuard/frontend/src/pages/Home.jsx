import { useState } from 'react'
import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  Popup,
  useMap
} from 'react-leaflet'
import {
  ArrowRight,
  BarChart3,
  CloudSun,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  ThermometerSun
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import 'leaflet/dist/leaflet.css'

/*
  -------------------------------------------------------
  DEMO LOCATIONS
  -------------------------------------------------------
  These are frontend coordinates.
  No backend API is required for the Map page.
*/

const routePoints = {
  Coimbatore: [11.0168, 76.9558],
  Gandhipuram: [11.0167, 76.9714],
  Saravanampatti: [11.0815, 77.0036],
  Singanallur: [11.001, 77.026],
  Ukkadam: [10.9916, 76.961],
  Tenkasi: [8.9591, 77.3152],
  Chennai: [13.0827, 80.2707],
  Kovipatti: [9.1724, 77.8682],
  Melagaram: [8.9617, 77.3149]
}

/*
  -------------------------------------------------------
  ROUTE PATHS
  -------------------------------------------------------
  Some routes get intermediate points so that the line
  looks like an actual road journey instead of a straight
  line.
*/

const routePaths = {
  'Coimbatore-Saravanampatti': [
    routePoints.Coimbatore,
    [11.0255, 76.9645],
    [11.045, 76.978],
    [11.062, 76.990],
    routePoints.Saravanampatti
  ],

  'Gandhipuram-Saravanampatti': [
    routePoints.Gandhipuram,
    [11.028, 76.978],
    [11.045, 76.986],
    [11.059, 76.994],
    routePoints.Saravanampatti
  ],

  'Coimbatore-Gandhipuram': [
    routePoints.Coimbatore,
    [11.019, 76.961],
    [11.023, 76.968],
    routePoints.Gandhipuram
  ],

  'Tenkasi-Melagaram': [
    routePoints.Tenkasi,
    [8.960, 77.312],
    [8.961, 77.315],
    routePoints.Melagaram
  ],

  'Tenkasi-Kovipatti': [
    routePoints.Tenkasi,
    [8.970, 77.40],
    [9.020, 77.55],
    [9.100, 77.70],
    routePoints.Kovipatti
  ]
}


/*
  -------------------------------------------------------
  MAP FIT COMPONENT
  -------------------------------------------------------
*/

function FitRoute({ points }) {
  const map = useMap()

  if (points && points.length > 1) {
    map.fitBounds(points, {
      padding: [40, 40]
    })
  }

  return null
}


/*
  -------------------------------------------------------
  HOME / LIVE MAP PAGE
  -------------------------------------------------------
*/

function Home() {
  const navigate = useNavigate()

  const [start, setStart] = useState('Coimbatore')
  const [destination, setDestination] = useState('Saravanampatti')

  const [submittedRoute, setSubmittedRoute] = useState({
    start: 'Coimbatore',
    destination: 'Saravanampatti'
  })

  /*
    Get route points
  */

  function buildRoadRoutePoints(startLocation, destinationLocation) {
    const start = routePoints[startLocation]
    const end = routePoints[destinationLocation]

    if (!start || !end) {
      return [start, end]
    }

    const steps = 10
    const curve = 0.25
    const path = []

    for (let index = 0; index <= steps; index += 1) {
      const t = index / steps
      const latitude = start[0] + (end[0] - start[0]) * t
      const longitude = start[1] + (end[1] - start[1]) * t

      const lateralOffset = Math.sin(t * Math.PI) * curve
      const latShift = lateralOffset * (end[1] - start[1]) * 0.035
      const lngShift = lateralOffset * (end[0] - start[0]) * 0.035

      path.push([
        latitude + latShift,
        longitude + lngShift
      ])
    }

    return path
  }

  function getRoutePoints(startLocation, destinationLocation) {
    const routeKey = `${startLocation}-${destinationLocation}`

    if (routePaths[routeKey]) {
      return routePaths[routeKey]
    }

    return buildRoadRoutePoints(startLocation, destinationLocation)
  }

  const points = getRoutePoints(
    submittedRoute.start,
    submittedRoute.destination
  )

  /*
    -------------------------------------------------------
    SUBMIT ROUTE
    -------------------------------------------------------
  */

  function handleRouteSubmit(event) {
    event.preventDefault()

    if (start === destination) {
      return
    }

    setSubmittedRoute({
      start,
      destination
    })
  }

  /*
    -------------------------------------------------------
    RENDER
    -------------------------------------------------------
  */

  return (
    <div className="route-home-page">

      {/* =================================================
          PAGE HEADER
      ================================================= */}

      <div className="page-heading">

        <div>

          <span className="dashboard-eyebrow">
            CLIMATE INTELLIGENCE
          </span>

          <h1>
            Live Route Map
          </h1>

          <p>
            View your route, current conditions, and climate risk before you travel.
          </p>

        </div>

        <div className="page-heading-badge">
          <ShieldCheck size={16} />
          AI Route Guidance
        </div>

      </div>


      {/* =================================================
          ROUTE PLANNER
      ================================================= */}

      <section className="route-planner dashboard-card">

        <div className="route-planner-heading">

          <div>

            <span className="card-label">
              ROUTE PLANNER
            </span>

            <h2>
              Where are you going?
            </h2>

          </div>

          <Navigation
            size={22}
            className="route-planner-icon"
          />

        </div>


        <form
          className="route-form"
          onSubmit={handleRouteSubmit}
        >

          {/* START */}

          <label>

            <span>
              Starting Location
            </span>

            <div className="route-input">

              <MapPin size={16} />

              <select
                value={start}
                onChange={(event) =>
                  setStart(event.target.value)
                }
              >

                {Object.keys(routePoints).map((place) => (

                  <option
                    key={place}
                    value={place}
                  >
                    {place}
                  </option>

                ))}

              </select>

            </div>

          </label>


          {/* ARROW */}

          <ArrowRight
            className="route-form-arrow"
            size={18}
          />


          {/* DESTINATION */}

          <label>

            <span>
              Destination
            </span>

            <div className="route-input">

              <Navigation size={16} />

              <select
                value={destination}
                onChange={(event) =>
                  setDestination(event.target.value)
                }
              >

                {Object.keys(routePoints)
                  .filter((place) => place !== start)
                  .map((place) => (

                    <option
                      key={place}
                      value={place}
                    >
                      {place}
                    </option>

                  ))}

              </select>

            </div>

          </label>


          {/* BUTTON */}

          <button
            className="route-submit"
            type="submit"
          >

            <Search size={16} />

            Show Route

          </button>

        </form>

      </section>


      {/* =================================================
          MAP + ROUTE SUMMARY
      ================================================= */}

      <section className="home-map-layout">


        {/* =================================================
            MAP
        ================================================= */}

        <div className="dashboard-card home-map-card">

          <div className="card-header">

            <div>

              <span className="card-label">
                LIVE MAP
              </span>

              <h2>
                {submittedRoute.start} → {submittedRoute.destination}
              </h2>

            </div>

            <span className="map-live-status">

              <span />

              LIVE

            </span>

          </div>


          {/* LEAFLET MAP */}

          <MapContainer
            className="home-map"
            center={points[0]}
            zoom={13}
            scrollWheelZoom={true}
          >

            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />


            <FitRoute points={points} />


            {/* START MARKER */}

            <CircleMarker
              center={points[0]}
              radius={10}
              pathOptions={{
                color: '#22c55e',
                fillColor: '#22c55e',
                fillOpacity: 1
              }}
            >

              <Popup>

                <strong>
                  Starting Location
                </strong>

                <br />

                {submittedRoute.start}

              </Popup>

            </CircleMarker>


            {/* DESTINATION MARKER */}

            <CircleMarker
              center={points[points.length - 1]}
              radius={10}
              pathOptions={{
                color: '#ef4444',
                fillColor: '#ef4444',
                fillOpacity: 1
              }}
            >

              <Popup>

                <strong>
                  Destination
                </strong>

                <br />

                {submittedRoute.destination}

              </Popup>

            </CircleMarker>


            {/* ROUTE LINE */}

            <Polyline
              positions={points}
              pathOptions={{
                color: '#22c55e',
                weight: 7,
                opacity: 0.9
              }}
            />

          </MapContainer>

        </div>


        {/* =================================================
            ROUTE SUMMARY
        ================================================= */}

        <div className="dashboard-card route-summary-card">

          <span className="card-label">
            RECOMMENDED ROUTE
          </span>

          <h2>
            Climate-safe route
          </h2>

          <p className="route-summary-copy">

            This route is currently suitable based on
            the available climate-risk information for
            the selected journey.

          </p>


          <div className="route-summary-score">

            <strong>
              92%
            </strong>

            <span>
              safer route score
            </span>

          </div>


          <div className="route-summary-stats">

            <div>

              <strong>
                6.8 km
              </strong>

              <span>
                Distance
              </span>

            </div>


            <div>

              <strong>
                18 min
              </strong>

              <span>
                Estimated time
              </span>

            </div>


            <div>

              <strong>
                Low
              </strong>

              <span>
                Current risk
              </span>

            </div>

          </div>


          <button
            className="text-action"
            type="button"
            onClick={() => navigate('/risk')}
          >

            See risk forecast

            <ArrowRight size={15} />

          </button>

        </div>

      </section>


      {/* =================================================
          CLIMATEGUARD OVERVIEW
      ================================================= */}

      <section className="dashboard-card website-overview">

        <div className="card-header">

          <div>

            <span className="card-label">
              ABOUT CLIMATEGUARD
            </span>

            <h2>
              Everything you need before you travel
            </h2>

          </div>

          <ShieldCheck
            size={21}
            className="chart-accent"
          />

        </div>


        <p className="overview-copy">

          ClimateGuard brings route planning, live map
          context, weather, risk forecasting, and past
          conditions into one place.

        </p>


        <div className="overview-items">


          <div>

            <MapPin size={17} />

            <strong>

              Route map

              <span>
                See the path between your starting
                location and destination.
              </span>

            </strong>

          </div>


          <div>

            <CloudSun size={17} />

            <strong>

              Route weather

              <span>
                Compare weather conditions during
                your journey.
              </span>

            </strong>

          </div>


          <div>

            <BarChart3 size={17} />

            <strong>

              Risk analysis

              <span>
                Review climate-risk information before
                travelling.
              </span>

            </strong>

          </div>


          <div>

            <ThermometerSun size={17} />

            <strong>

              Travel context

              <span>
                Consider rainfall, heat, wind, and
                visibility before travelling.
              </span>

            </strong>

          </div>


        </div>

      </section>

    </div>
  )
}

export default Home