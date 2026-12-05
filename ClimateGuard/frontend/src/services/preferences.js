const storageKey = "climateguard.preferences";
const defaults = { alerts: true, location: true, compact: false, unit: "Celsius" };

export function readPreferences() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(storageKey)) };
  } catch {
    return { ...defaults };
  }
}

export function savePreferences(preferences) {
  localStorage.setItem(storageKey, JSON.stringify(preferences));
}

export function formatTemperature(celsius, unit) {
  if (celsius == null || !Number.isFinite(Number(celsius))) return "Unavailable";
  return unit === "Fahrenheit"
    ? Math.round((Number(celsius) * 9 / 5 + 32) * 10) / 10 + "°F"
    : celsius + "°C";
}
