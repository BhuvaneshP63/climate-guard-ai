const modes = ["car", "motorcycle", "bicycle", "pedestrian"];
const validEnd = end => end && typeof end.name === "string" && end.name.trim().length > 0 &&
  end.name.length <= 200 && (end.place == null || (Number.isFinite(end.place.latitude) &&
  Math.abs(end.place.latitude) <= 90 && Number.isFinite(end.place.longitude) && Math.abs(end.place.longitude) <= 180));
export function valid(journey) {
  return journey && modes.includes(journey.mode) && validEnd(journey.start) && validEnd(journey.destination) &&
    Array.isArray(journey.stops) && journey.stops.length <= 8 && journey.stops.every(stop => validEnd(stop) && stop.place);
}
export function sharedJourney() {
  try {
    const value = JSON.parse(new URLSearchParams(location.hash.slice(1)).get("journey"));
    return valid(value) ? value : null;
  } catch { return null; }
}
