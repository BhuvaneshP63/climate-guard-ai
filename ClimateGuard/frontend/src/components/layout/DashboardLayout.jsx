import {Translated} from "../../services/language";
import { useLocationContext } from "../../context/LocationContext"
import Sidebar from './Sidebar'
import TopNavbar from './TopNavbar'
import { useState } from 'react'
import LocationMap from '../LocationMap'
import { Outlet, useLocation } from 'react-router-dom'

function DashboardLayout() {
  const { pathname } = useLocation()
  const { location } = useLocationContext()
  const showPlaceSearch = ['/history', '/help'].includes(pathname)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className={`dashboard-layout ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <Sidebar onNavigate={() => setSidebarOpen(false)} />

      <div className="main-wrapper">
        <TopNavbar onMenuClick={() => setSidebarOpen((open) => !open)} />

        <main className="main-content">
          {showPlaceSearch && <LocationMap />}
          {!location && ["/weather","/risk"].includes(pathname) ?
            <section className="dashboard-card"><h1><Translated>{pathname === "/weather" ? "Weather" : "Risk Prediction"}</Translated></h1>
              <p><Translated>Select a location to load the forecast.</Translated></p><LocationMap /></section> : <Outlet />}
        </main>
      </div>
    </div>
  )
}

export default DashboardLayout