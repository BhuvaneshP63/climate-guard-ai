export const maxStartAccuracy = 100;

export function coarseLocationMessage(accuracy) {
  const distance = accuracy >= 1000 ? (accuracy / 1000).toFixed(1) + " km" : Math.ceil(accuracy) + " m";
  return "Device estimate ±" + distance + " is too broad. Enable precise location, search for your street or pin your start.";
}
