import { buildApiUrl } from './api.js'
import { localMatches, placeRank } from './geocodingApi.js'

const recentPlaces = new Map()

async function photonPlaces(query, signal) {
  const params = new URLSearchParams({
    q: query.trim(), bbox: '76.2,8.0,80.4,13.6', limit: '20', lang: 'en'
  })
  const response = await fetch('https://photon.komoot.io/api/?' + params, { signal })
  if (!response.ok) throw new Error('Place search unavailable')
  const data = await response.json()
  return data.features.flatMap(({ properties: p, geometry }) => {
    if (p.countrycode?.toLowerCase() !== 'in' || p.state?.toLowerCase() !== 'tamil nadu' || !p.name) return []
    const [longitude, latitude] = geometry.coordinates
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return []
    const name = [...new Set([p.name, p.district, p.city, p.county, p.state].filter(Boolean))].join(', ')
    return [{ name, latitude, longitude }]
  })
}

async function fetchPlaces(query, signal) {
  const timeout = () => AbortSignal.any([signal, AbortSignal.timeout(5000)])
  let photonResponded = false
  try {
    const places = await photonPlaces(query, timeout())
    if (places.length) return places
    photonResponded = true
  } catch (error) {
    if (signal.aborted) throw error
  }
  const params = new URLSearchParams({ name: query.trim(), count: '50', countryCode: 'IN', format: 'json' })
  try {
    const response = await fetch('https://geocoding-api.open-meteo.com/v1/search?' + params, { signal: timeout() })
    if (!response.ok) throw new Error('City search unavailable')
    const data = await response.json()
    return (data.results || []).filter(p => p.country_code === 'IN' && p.admin1 === 'Tamil Nadu'
      && Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
      .map(p => ({ name: [...new Set([p.name, p.admin2, p.admin1].filter(Boolean))].join(', '),
        latitude: p.latitude, longitude: p.longitude }))
  } catch (error) {
    if (photonResponded && !signal.aborted) return []
    throw error
  }
}

function placeKey(place) {
  return [place.name, place.latitude, place.longitude].join('|')
}

export async function tamilNaduPlaces(query, signal, onDirectoryResults) {
  const directory = fetch(buildApiUrl('/api/places?q=' + encodeURIComponent(query)), { signal })
    .then(async response => {
      if (!response.ok) throw new Error('Directory unavailable')
      return (await response.json()).places
    })
  const earlyResults = directory.then(places => {
    if (!signal.aborted && places.length) onDirectoryResults?.(places)
    return places
  })
  const [local, online] = await Promise.allSettled([earlyResults, fetchPlaces(query, signal)])
  if (signal.aborted) throw signal.reason
  if (local.status === 'rejected' && online.status === 'rejected') throw online.reason
  const results = [...(local.value || []), ...(online.value || [])]
  for (const place of results) recentPlaces.set(placeKey(place), place)
  while (recentPlaces.size > 250) recentPlaces.delete(recentPlaces.keys().next().value)
  return results
}

export function suggestions(query, remote) {
  const candidates = new Map()
  for (const place of [...localMatches(query), ...recentPlaces.values(), ...remote]) {
    candidates.set(placeKey(place), place)
  }
  const returned = new Set(remote.map(placeKey))
  return [...candidates.values()].map(place => ({ place, rank: Math.min(placeRank(query, place.name), place.tamilName ? placeRank(query, place.tamilName) : Infinity) }))
    .filter(({ place, rank }) => Number.isFinite(rank) || returned.has(placeKey(place)))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 12)
    .map(({ place }) => place)
}
