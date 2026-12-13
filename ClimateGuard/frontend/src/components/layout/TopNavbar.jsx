import {useLanguage,setLanguage} from "../../services/language";
import { useRef, useState } from 'react'
import DeviceLocation from '../DeviceLocation'
import RoutePlaceInput from '../RoutePlaceInput'
import { useLocationContext } from '../../context/LocationContext'
import {

  MapPin,
  ChevronDown,
  Menu, Languages,
} from 'lucide-react'

function TopNavbar({ onMenuClick }) {
  const {t,language}=useLanguage();
  const { location, updateLocation } = useLocationContext()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const trigger = useRef(null)
  function close() { setOpen(false); setQuery(''); trigger.current?.focus() }
  function select(place) { updateLocation(place); close() }
  return (
    <header className="top-navbar">
      <div className="navbar-left">
        <button className="mobile-menu-btn" type="button" aria-label={t("Open navigation")} onClick={onMenuClick}>
          <Menu size={21} />
        </button>

        <div className="header-place" onBlur={e => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
        }} onKeyDown={e => { if (e.key === 'Escape') close() }}>
        <button ref={trigger} type="button" className="location-display" aria-expanded={open}
          aria-label={'Change current location: ' + (location?.name || t("Choose location"))} onClick={() => setOpen(!open)}>
          <MapPin size={17} />
          <div>
            <span>{Number.isFinite(location?.accuracy) ? t("Device estimate · ±") + Math.ceil(location?.accuracy) + " m" : t("Selected location")}</span>
            <strong>{(location?.name || t("Choose location"))}</strong>
          </div>
          <ChevronDown size={15} />
        </button>
        {open && <div className="header-place-panel" aria-label={t("Choose current location")}>
          <RoutePlaceInput label={t("Search for your village or town")} value={query}
            onChange={(name, place) => { setQuery(name); if (place) select(place) }} />
          <DeviceLocation onSelect={select} />
          {location && <button type="button" className="pin-start" onClick={() => select(null)}>{t("Clear location")}</button>}
        </div>}
        </div>
      </div>

    <label className="cg-language"><Languages size={17} aria-hidden="true"/><select aria-label="Interface language" value={language} onChange={e=>setLanguage(e.target.value)}><option value="en">English</option><option value="ta">தமிழ்</option></select><ChevronDown size={15} aria-hidden="true"/></label></header>
  )
}

export default TopNavbar
