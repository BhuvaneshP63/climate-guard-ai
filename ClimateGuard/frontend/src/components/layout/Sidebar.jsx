import {useLanguage} from "../../services/language";
import {
  LayoutDashboard,
  CloudSun,
  TriangleAlert,
  Route,
  History,
  Settings,
  CircleHelp,
  Menu,
} from 'lucide-react'
import Atmosphere from '../Atmosphere'
import { NavLink } from 'react-router-dom'

function Sidebar({ onNavigate }) {
  const {t}=useLanguage();
  const menuItems = [
    {
      label: 'Dashboard',
      icon: LayoutDashboard,
      path: '/',
    },
    {
      label: 'Weather',
      icon: CloudSun,
      path: '/weather',
    },
    {
      label: 'Risk Prediction',
      icon: TriangleAlert,
      path: '/risk',
    },
    {
      label: 'Safe Route',
      icon: Route,
      path: '/route',
    },
    {
      label: 'History',
      icon: History,
      path: '/history',
    },
  ]

  const bottomItems = [
    {
      label: 'Settings',
      icon: Settings,
      path: '/settings',
    },
    {
      label: 'Help',
      icon: CircleHelp,
      path: '/help',
    },
  ]

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="brand-model"><Atmosphere /></div>

        <div>
          <h2>ClimateGuard</h2>
          <span>AI Climate Intelligence</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        <p className="nav-section-title">
          <Menu size={17} />
          <span>{t("MAIN MENU")}</span>
        </p>

        {menuItems.map((item) => {
          const Icon = item.icon

          return (
            <NavLink
              to={item.path}
              onClick={onNavigate}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              key={item.label}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{t(item.label)}</span>
            </NavLink>
          )
        })}
      </nav>

      <div className="sidebar-bottom">
        <p className="nav-section-title">
          <Settings size={16} />
          <span>SYSTEM</span>
        </p>

        {bottomItems.map((item) => {
          const Icon = item.icon

          return (
            <NavLink to={item.path} onClick={onNavigate} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} key={item.label}>
              <Icon size={19} strokeWidth={1.8} />
              <span>{t(item.label)}</span>
            </NavLink>
          )
        })}
      </div>

      <div className="sidebar-status">
        <div className="status-dot"></div>

        <div>
          <strong>System Online</strong>
          <span>AI monitoring active</span>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar