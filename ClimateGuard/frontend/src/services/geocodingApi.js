const places = [
  ['Coimbatore', 11.0168, 76.9558], ['Chennai', 13.0827, 80.2707],
  ['Saravanampatti', 11.076, 77.002], ['Tiruppur', 11.1085, 77.3411],
  ['Madurai', 9.9252, 78.1198], ['Salem', 11.6643, 78.146],
  ['Erode', 11.341, 77.7172], ['Tiruchirappalli', 10.7905, 78.7047],
  ['Pollachi', 10.6581, 77.0087], ['Mettupalayam', 11.2997, 76.934],
  ['Ooty', 11.4102, 76.695], ['Tirunelveli', 8.7139, 77.7567],
  ['Thirukkurungudi', 8.44778, 77.56194]
]
const aliases = { trichy: 'tiruchirappalli', kovai: 'coimbatore', tirupur: 'tiruppur', udhagamandalam: 'ooty',
  'திருக்குறுங்குடி': 'thirukkurungudi', tirukurungudi: 'thirukkurungudi' }

// Distance to the closest prefix, including a swapped pair of adjacent letters.
function prefixDistance(query, name) {
  const limit = Math.min(name.length, query.length + 2)
  let prev = Array.from({ length: limit + 1 }, (_, i) => i)
  let before = prev
  for (let i = 1; i <= query.length; i++) {
    const row = [i]
    for (let j = 1; j <= limit; j++) {
      row[j] = Math.min(row[j - 1] + 1, prev[j] + 1,
        prev[j - 1] + Number(query[i - 1] !== name[j - 1]))
      if (i > 1 && j > 1 && query[i - 1] === name[j - 2] && query[i - 2] === name[j - 1])
        row[j] = Math.min(row[j], before[j - 2] + 1)
    }
    before = prev
    prev = row
  }
  return Math.min(...prev)
}

export function placeRank(query, label) {
  const key = query.trim().toLowerCase()
  const name = label.split(',')[0].trim().toLowerCase()
  if (key.length < 2) return Infinity
  const names = [name, ...Object.keys(aliases).filter(alias => aliases[alias] === name)]
  let best = Infinity
  for (const candidate of names) {
    if (candidate === key) return 0
    if (candidate.startsWith(key)) best = Math.min(best, 1)
    else if (candidate.includes(key)) best = Math.min(best, 2)
    else if (key.length >= 3 && key.length <= candidate.length + 2) {
      const distance = prefixDistance(key, candidate)
      if (distance <= (key.length >= 6 ? 2 : 1)) best = Math.min(best, 3 + distance)
    }
  }
  return best
}

export function localMatches(query) {
  return places.map(([name, latitude, longitude]) => ({ name: name + ', Tamil Nadu', latitude, longitude }))
    .filter(place => Number.isFinite(placeRank(query, place.name)))
}

export async function searchLocation(query, signal) {
  const params = new URLSearchParams({ name: query.trim(), count: '8', language: 'en', format: 'json' })
  const response = await fetch('https://geocoding-api.open-meteo.com/v1/search?' + params, { signal })
  if (!response.ok) throw new Error('City search is unavailable')
  const { results = [] } = await response.json()
  return results.filter(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
    .map(p => ({ name: [...new Set([p.name, p.admin1, p.country].filter(Boolean))].join(', '),
      latitude: p.latitude, longitude: p.longitude }))
}
