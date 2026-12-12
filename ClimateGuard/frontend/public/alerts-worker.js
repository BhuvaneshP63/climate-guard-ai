// Only explicitly subscribed routes are stored. No GPS watch or account is needed.
const tag = "climateguard-advisories";
let running;
async function scan() {
  const cache = await caches.open(tag);
  const saved = await cache.match("/watched");
  if (!saved || self.Notification?.permission !== "granted") return;
  const {routes,version,tamil} = await saved.json();
  const previous = await cache.match("/seen");
  const seen = new Set(previous ? await previous.json() : []);
  for (const route of routes) {
    try {
      const response = await fetch("/api/journey-notices", {
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(route), signal:AbortSignal.timeout(30000)
      });
      if(!response.ok) continue;
      const {notices} = await response.json();
      for(const notice of notices) {
        const id=JSON.stringify([notice.source,notice.title,notice.district,notice.issuedAt,notice.through]);
        if(seen.has(id) || (notice.expiresAt && Date.parse(notice.expiresAt)<=Date.now())) continue;
        const current=await cache.match("/watched");
        if(!current || (await current.json()).version!==version) return;
        await self.registration.showNotification(tamil?"சேமித்த வழிக்கான அறிவிப்பு":"Saved journey advisory",{
          body:notice.title+" · "+notice.district+" · "+(tamil?"கடைசி நாள் ":"Through ")+notice.through,
          data:{source:notice.source},tag:id
        });
        seen.add(id);
        await cache.put("/seen",Response.json([...seen].slice(-300)));
      }
    } catch { /* Keep existing alerts and retry on the next scheduled check. */ }
  }
}
function check(){
  if(!running) running=scan().finally(()=>{running=null;});
  return running;
}
self.addEventListener("sync",event=>{
  if(event.tag===tag) event.waitUntil(check());
});
self.addEventListener("periodicsync",event=>{
  if(event.tag===tag) event.waitUntil(check());
});
self.addEventListener("message",event=>{
  if(event.data===tag) event.waitUntil(check());
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  let link="/route";
  try {
    const url=new URL(event.notification.data.source);
    if(url.protocol==="https:" && /\.(gov|nic)\.in$/.test(url.hostname)) link=url.href;
  } catch { /* Open the planner if the source is unavailable. */ }
  event.waitUntil(self.clients.openWindow(link));
});
