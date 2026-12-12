import {useLanguage} from "../services/language";
import { useEffect, useId, useState } from 'react'
import { suggestions, tamilNaduPlaces } from '../services/tamilNaduPlaces'
import '../styles/location.css'

export default function RoutePlaceInput({ label, value, onChange }) {
  const {t}=useLanguage();
  const id = useId()
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState(null)
  const [index, setIndex] = useState(-1)
  const query = value.trim()
  const visible = open && query.length >= 2 && !query.startsWith('My location ·')
  const current = reply?.query === query ? reply : null
  const matches = suggestions(query, current?.places || [])

  useEffect(() => {
    if (!visible) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const places = await tamilNaduPlaces(query, controller.signal, places => setReply({ query, places }))
        if (!controller.signal.aborted) setReply({ query, places })
      } catch {
        if (!controller.signal.aborted) setReply({ query, places: [], offline: true })
      }
    }, 350)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, visible])

  function select(place) {
    onChange(place.name, place)
    setOpen(false)
    setIndex(-1)
  }
  function keyDown(event) {
    if (event.key === 'Escape') { setOpen(false); return }
    if (event.key === 'Enter' && visible && matches[index]) {
      event.preventDefault()
      select(matches[index])
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && matches.length) {
      event.preventDefault()
      setOpen(true)
      const next = index < 0
        ? (event.key === 'ArrowDown' ? 0 : matches.length - 1)
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length
      setIndex(next)
      document.getElementById(id + next)?.scrollIntoView({ block: 'nearest' })
    }
  }
  return <div className="tn-place" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
  }}>
    <input aria-label={label} role="combobox" aria-autocomplete="list" aria-expanded={visible}
      aria-controls={visible ? id : undefined} aria-activedescendant={visible && matches[index] ? id + index : undefined}
      placeholder={t("Village or locality, district")} autoComplete="off" value={value}
      onFocus={() => setOpen(true)} onKeyDown={keyDown}
      onChange={e => { onChange(e.target.value, null); setIndex(-1); setOpen(true) }}/>
    {visible && <div className="tn-options">
      <div role="listbox" id={id} aria-label={label}>{matches.map((place, i) =>
        <button id={id + i} role="option" aria-selected={index === i} type="button" tabIndex={-1}
          key={place.name + place.latitude + ',' + place.longitude}
          onMouseDown={e => e.preventDefault()} onClick={() => select(place)}><strong>{place.name.split(',')[0]}</strong><span className="place-area">{place.name.split(',').slice(1).join(',').trim()}</span>{place.tamilName && <small lang="ta">{place.tamilName}</small>}
          {matches.some((other, j) => j !== i && other.name === place.name) &&
            <small>{place.latitude.toFixed(4)}, {place.longitude.toFixed(4)}</small>}
        </button>)}</div>
      <small role="status">{t(!current ? 'Searching Tamil Nadu…' : current.offline ? 'Online search unavailable. Local matches are shown.' : !matches.length ? 'No matches. Try a nearby town or another spelling.' : '')}</small>
    </div>}
  </div>
}
