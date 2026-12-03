export function compareHealth(route, routes) {
    const key = a => JSON.stringify([a.source,a.district,a.title,a.from,a.geometry]);
    const zones = r => (r.healthAlerts || []).filter(a => a.kind === "containment");
    const own = new Set(zones(route).map(key));
    const other = new Map(routes.flatMap(r => zones(r).map(a => [key(a),a.title])));
    const avoids = [...other].filter(([k]) => !own.has(k)).map(([,title]) => title);
    const extra = Math.round((route.durationMinutes - Math.min(...routes.map(r => r.durationMinutes))) * 10) / 10;
    return [own.size ? `Crosses ${own.size} listed zone(s)` : "", avoids.length ? "Avoids " + avoids.join(", ") : "",
        own.size || avoids.length ? "" : "Zone status unknown", extra ? `+${extra} min vs fastest` : "Fastest available time"].filter(Boolean).join(" · ");
}
