import {
  CloudSun,
  Droplets,
  Wind,
  CloudRain,
  Eye,
} from 'lucide-react'

function CurrentWeather() {
  return (
    <div className="dashboard-card weather-card">
      <div className="card-header">
        <div>
          <span className="card-label">LIVE WEATHER</span>
          <h3>Current Conditions</h3>
        </div>

        <div className="card-icon weather-icon">
          <CloudSun size={20} />
        </div>
      </div>

      <div className="weather-main">
        <div className="temperature">
          <strong>28°</strong>
          <span>C</span>
        </div>

        <div className="weather-condition">
          <CloudSun size={34} />
          <div>
            <strong>Partly Cloudy</strong>
            <span>Feels like 30°C</span>
          </div>
        </div>
      </div>

      <div className="weather-location">
        <span>📍 Coimbatore, Tamil Nadu</span>
        <span>Updated 3 min ago</span>
      </div>

      <div className="weather-stats">
        <div className="weather-stat">
          <div className="weather-stat-icon humidity">
            <Droplets size={15} />
          </div>

          <div>
            <span>Humidity</span>
            <strong>74%</strong>
          </div>
        </div>

        <div className="weather-stat">
          <div className="weather-stat-icon rainfall">
            <CloudRain size={15} />
          </div>

          <div>
            <span>Rainfall</span>
            <strong>8.4 mm</strong>
          </div>
        </div>

        <div className="weather-stat">
          <div className="weather-stat-icon wind">
            <Wind size={15} />
          </div>

          <div>
            <span>Wind</span>
            <strong>14 km/h</strong>
          </div>
        </div>

        <div className="weather-stat">
          <div className="weather-stat-icon visibility">
            <Eye size={15} />
          </div>

          <div>
            <span>Visibility</span>
            <strong>8.2 km</strong>
          </div>
        </div>
      </div>

      <div className="weather-footer">
        <span>Today's range</span>
        <strong>24° — 31°C</strong>
      </div>
    </div>
  )
}

export default CurrentWeather