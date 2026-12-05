export const maxStartAccuracy = 100;

export function coarseLocationMessage(accuracy) {
  const distance = accuracy >= 1000 ? (accuracy / 1000).toFixed(1) + " km" : Math.ceil(accuracy) + " m";
  return "Device estimate ±" + distance + " is too broad. Enable precise location, search for your street or pin your start.";
}

// Some browsers send a single coarse watch event until the device moves.
export function watchFreshLocation(geo, onReading, onError) {
  const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 };
  let active = true;
  let precise = false;
  let fallbackRequested = false;
  let latest = 0;
  function receive(position) {
    const { coords, timestamp } = position;
    const { accuracy, latitude, longitude } = coords;
    if (!active || ![accuracy, latitude, longitude, timestamp].every(Number.isFinite)
        || accuracy < 0 || Math.abs(latitude) > 90 || Math.abs(longitude) > 180
        || timestamp < latest || Math.abs(Date.now() - timestamp) > 15000) return;
    if (accuracy <= maxStartAccuracy) latest = timestamp;
    if (accuracy <= 20) precise = true;
    onReading(position);
  }
  function fail(error) {
    if (!active) return;
    if (error.code === 1) stop();
    else if (!fallbackRequested && !precise) {
      fallbackRequested = true;
      // A device can have a network position even when its GPS provider is unavailable.
      geo.getCurrentPosition(receive, fallbackError => {
        if (fallbackError.code === 1) fail(fallbackError);
      }, { enableHighAccuracy: false, maximumAge: 0, timeout: 8000 });
    }
    onError(error);
  }
  const timers = [];
  let id;
  function stop() {
    active = false;
    timers.forEach(clearTimeout);
    if (id !== undefined) geo.clearWatch(id);
  }
  id = geo.watchPosition(receive, fail, options);
  for (const delay of [3000, 13000, 23000]) {
    timers.push(setTimeout(() => {
      if (!active || precise) return;
      geo.getCurrentPosition(receive, error => {
        if (error.code === 1) fail(error);
      }, { ...options, timeout: 9000 });
    }, delay));
  }
  return stop;
}
