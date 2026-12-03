import Sidebar from './Sidebar'
import TopNavbar from './TopNavbar'
import { useState } from 'react'
import LocationMap from '../LocationMap'
import { Outlet, useLocation } from 'react-router-dom'

function DashboardLayout() {
  const { pathname } = useLocation()
  const showPlaceSearch = ['/history', '/help'].includes(pathname)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className={`dashboard-layout ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <Sidebar onNavigate={() => setSidebarOpen(false)} />

      <div className="main-wrapper">
        <TopNavbar onMenuClick={() => setSidebarOpen((open) => !open)} />

        <main className="main-content">
          {showPlaceSearch && <LocationMap />}
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default DashboardLayout