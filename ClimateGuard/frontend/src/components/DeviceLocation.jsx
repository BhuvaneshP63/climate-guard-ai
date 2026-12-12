import {useLanguage} from "../services/language";
import { watchFreshLocation, maxStartAccuracy, coarseLocationMessage } from "../services/deviceAccuracy";
import { useEffect, useRef, useState } from 'react'
import { LocateFixed } from 'lucide-react'

export default function DeviceLocation({ onSelect }) {
  const {t}=useLanguage();
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const cancel = useRef(null)
  useEffect(() => () => cancel.current?.(), [])
  function locate() {
    const geo = navigator.geolocation
    if (!geo) { setStatus('Location unavailable. Search for a village instead.'); return }
    setBusy(true)
    setStatus('Refining device location…')
    let best, stopWatch, timer, active = true
    function stop() {
      active = false
      clearTimeout(timer)
      stopWatch?.()
      cancel.current = null
    }
    function finish(message) {
      if (!active) return
      stop()
      setBusy(false)
      if (!best) { setStatus(message); return }
      if (best.accuracy > maxStartAccuracy) {
        setStatus(coarseLocationMessage(best.accuracy))
        return
      }
      setStatus('')
      onSelect({ name: 'My location · ' + best.latitude.toFixed(6) + ', ' + best.longitude.toFixed(6),
        latitude: best.latitude, longitude: best.longitude, accuracy: best.accuracy })
    }
    cancel.current = stop
    timer = setTimeout(() => finish('No location fix. Retry or select a place.'), 30000)
    stopWatch = watchFreshLocation(geo, ({coords,timestamp}) => {
      if (Date.now() - timestamp > 30000) return
      if (!active || !Number.isFinite(coords.accuracy)) return
      if (!best || coords.accuracy < best.accuracy) best = coords
      if (best.accuracy <= 20) finish('')
      else if (best.accuracy > maxStartAccuracy) setStatus(coarseLocationMessage(best.accuracy))
      else setStatus('Refining location · best accuracy ±' + Math.ceil(best.accuracy) + ' m')
    }, err => {
      if (err.code === 1) { best = null; finish('Allow location access in browser settings.') }
    })
  }
  return <div className="device-location"><button type="button" aria-disabled={busy} onClick={() => { if (!busy) locate() }}>
    <LocateFixed size={16} />{t(busy ? 'Locating…' : 'Use my current location')}
  </button><small role="status">{t(status)}</small></div>
}
