import {
  Map,
  Navigation,
  Layers,
  Maximize2,
  LocateFixed,
} from 'lucide-react'

function LiveRiskMap() {
  return (
    <div className="dashboard-card live-map-card">
      <div className="card-header">
        <div>
          <span className="card-label">LIVE MONITORING</span>
          <h3>Hyperlocal Risk Map</h3>
        </div>

        <div className="map-live-status">
          <span></span>
          LIVE
        </div>
      </div>

      <div className="risk-map">
        <div className="map-grid"></div>

        <div className="map-road road-1"></div>
        <div className="map-road road-2"></div>
        <div className="map-road road-3"></div>
        <div className="map-road road-4"></div>

        <div className="risk-zone zone-green">
          <span>Low</span>
        </div>

        <div className="risk-zone zone-yellow">
          <span>Moderate</span>
        </div>

        <div className="risk-zone zone-red">
          <span>High</span>
        </div>

        <div className="location-marker">
          <div className="marker-pulse"></div>
          <LocateFixed size={15} />
        </div>

        <div className="map-location-label">
          <strong>Your Location</strong>
          <span>Coimbatore</span>
        </div>

        <div className="map-controls">
          <button title="Layers">
            <Layers size={16} />
          </button>

          <button title="Locate me">
            <Navigation size={16} />
          </button>

          <button title="Fullscreen">
            <Maximize2 size={16} />
          </button>
        </div>

        <div className="map-legend">
          <strong>Risk level</strong>

          <div>
            <span className="legend-dot low"></span>
            Low
          </div>

          <div>
            <span className="legend-dot moderate"></span>
            Moderate
          </div>

          <div>
            <span className="legend-dot high"></span>
            High
          </div>
        </div>

        <div className="map-type">
          <Map size={13} />
          Risk View
        </div>
      </div>

      <div className="map-footer">
        <span>Last updated 2 min ago</span>
        <strong>3 risk zones detected</strong>
      </div>
    </div>
  )
}

export default LiveRiskMap