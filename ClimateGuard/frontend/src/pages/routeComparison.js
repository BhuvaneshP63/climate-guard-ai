export function compareHealth(route, routes, language="en") {
    const key = a => JSON.stringify([a.source,a.district,a.title,a.from,a.geometry]);
    const zones = r => (r.healthAlerts || []).filter(a => a.kind === "containment");
    const own = new Set(zones(route).map(key));
    const other = new Map(routes.flatMap(r => zones(r).map(a => [key(a),a.title])));
    const avoids = [...other].filter(([k]) => !own.has(k)).map(([,title]) => title);
    const extra = Math.round((route.durationMinutes - Math.min(...routes.map(r => r.durationMinutes))) * 10) / 10;
    if(language==="ta") return [
        own.size ? own.size+" கட்டுப்பாட்டுப் பகுதிகளைக் கடக்கிறது" : "",
        avoids.length ? "தவிர்க்கும் பகுதிகள் · "+avoids.join(", ") : "",
        own.size || avoids.length ? "" : "பகுதி நிலை தெரியவில்லை",
        extra ? "கூடுதலாக "+extra+" நிமிடங்கள்" : "குறைந்த பயண நேரம்"
    ].filter(Boolean).join(" · ");
    return [own.size ? `Crosses ${own.size} listed zone(s)` : "", avoids.length ? "Avoids " + avoids.join(", ") : "",
        own.size || avoids.length ? "" : "Zone status unknown", extra ? `+${extra} min vs fastest` : "Fastest available time"].filter(Boolean).join(" · ");
}
