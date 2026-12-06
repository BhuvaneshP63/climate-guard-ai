const key = "climateguard.routeHistory";
const enabledKey = "climateguard.recordHistory";
export function historyEnabled() {
  try { return localStorage.getItem(enabledKey) === "true"; } catch { return false; }
}
export function setHistoryEnabled(enabled) { localStorage.setItem(enabledKey, String(enabled)); }
export function routeHistory() {
  try {
    const entries = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(entries) ? entries.filter(e => typeof e?.start === "string" && typeof e.destination === "string") : [];
  } catch { return []; }
}
export function clearHistory() { localStorage.removeItem(key); }
export function recordJourney(start, destination, mode) {
  if (!historyEnabled()) return;
  try {
    const others = routeHistory().filter(e => e.start !== start || e.destination !== destination || e.mode !== mode);
    localStorage.setItem(key, JSON.stringify([{start,destination,mode,time:Date.now()}, ...others].slice(0,30)));
  } catch { /* A full browser store must not interrupt directions. */ }
}
