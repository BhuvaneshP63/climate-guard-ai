import {Translated} from "../services/language";
import { useEffect, useState } from 'react'
import { Circle, CircleMarker, MapContainer, Popup, Tooltip, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { useLocationContext } from '../context/LocationContext'
import LocationSelector from './LocationSelector'

function ChoosePin({onPin, pinLabel}) {
  useMapEvents({click({latlng}) {
    onPin({name: pinLabel + " · " + latlng.lat.toFixed(6) + ", " + latlng.lng.toFixed(6),
      latitude:latlng.lat, longitude:latlng.lng})
  }})
  return null
}

function Recenter({ latitude, longitude, destination, accuracy, picking }) {
  const map = useMap()
  useEffect(() => {
    if (destination && !Number.isFinite(accuracy)) {
      map.fitBounds([[latitude, longitude], [destination.latitude, destination.longitude]], { padding: [32, 32], maxZoom: 14 })
    } else {
      map.setView([latitude, longitude], accuracy > 100 ? Math.max(3,Math.floor(Math.log2(18000000 / accuracy))) : picking || accuracy <= 100 ? 17 : 12)
    }
  }, [latitude, longitude, destination, accuracy, picking, map])
  return null
}

export default function LocationMap({ place, destination, showSearch = true, toolbar = false, pinLabel = "Pinned start", onPin }) {
  const { location } = useLocationContext()
  const selected = place || (showSearch ? location : null)
  const { name, latitude, longitude, accuracy } = selected || {latitude:20,longitude:78}
  const [failed, setFailed] = useState(false)
  if (!selected && showSearch) return <LocationSelector/>
  return <section className={`dashboard-card location-atlas${toolbar ? " location-toolbar-map" : ""}`} aria-label="Selected location map">
    {showSearch ? <LocationSelector/> : <strong className="map-place-name">{destination ? name + " → " + destination.name : name}</strong>}
    <MapContainer center={[latitude, longitude]} zoom={selected ? 12 : 4} touchZoom={true} scrollWheelZoom={toolbar || Boolean(onPin)} className="place-map">
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' eventHandlers={{ tileerror: () => setFailed(true), tileload: () => setFailed(false) }}/>
      {onPin && <ChoosePin pinLabel={pinLabel} onPin={onPin}/>}
      {Number.isFinite(accuracy) && <Circle center={[latitude, longitude]} radius={accuracy} interactive={false}
        pathOptions={{color:'#11746b',weight:1,fillOpacity:.12}}/>}
      {selected && <Recenter accuracy={accuracy} picking={Boolean(onPin)} latitude={latitude} longitude={longitude} destination={destination}/>}
      {selected && <CircleMarker center={[latitude, longitude]} radius={9} pathOptions={{color:'#fff', weight:3, fillColor:'#08665b', fillOpacity:1}}>{destination && <Tooltip permanent direction="top"><Translated>Start</Translated></Tooltip>}<Popup>{name}</Popup></CircleMarker>}
      {destination && <CircleMarker center={[destination.latitude, destination.longitude]} radius={9}
        pathOptions={{ color: '#fff', weight: 3, fillColor: '#934719', fillOpacity: 1 }}>
        <Tooltip permanent direction="top"><Translated>Destination</Translated></Tooltip><Popup>{destination.name}</Popup>
      </CircleMarker>}
    </MapContainer>
    {selected && <footer>{failed ? 'Map tiles unavailable · ' : ''}{latitude.toFixed(4)}°, {longitude.toFixed(4)}°</footer>}
  </section>
}
