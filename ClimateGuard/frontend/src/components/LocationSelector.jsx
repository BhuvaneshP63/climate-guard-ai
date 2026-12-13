import {Translated} from "../services/language";
import DeviceLocation from "./DeviceLocation"
import { useState } from 'react'
import { MapPin } from 'lucide-react'
import RoutePlaceInput from './RoutePlaceInput'
import { useLocationContext } from '../context/LocationContext'

export default function LocationSelector() {
  const { location, updateLocation } = useLocationContext()
  const [query, setQuery] = useState('')
  return <section className="place-picker" aria-label="Location search">
    <div className="place-heading"><MapPin size={21}/><div><small><Translated>Selected location</Translated></small><strong>{location?.name || <Translated>Choose location</Translated>}</strong></div></div>
    <RoutePlaceInput label="Search Tamil Nadu places" value={query} onChange={(name, place) => {
      setQuery(place ? '' : name)
      if (place) updateLocation(place)
    }}/>
    <DeviceLocation onSelect={updateLocation}/>
  </section>
}
