const tag="climateguard-advisories";
const registration=async()=>{
  await navigator.serviceWorker.register("/alerts-worker.js");
  return navigator.serviceWorker.ready;
};
let pending=Promise.resolve();
export function syncSubscriptions(rows) {
  const routes=rows.filter(j=>j.background && j.line).map(j=>({
    line:j.line,names:[j.start,...j.stops,j.destination].map(p=>p.name)
  }));
  pending=pending.catch(()=>{}).then(async()=>{
    const cache=await caches.open(tag);
    if(!routes.length){
      await cache.delete("/watched");
      await cache.delete("/seen");
      const reg=await navigator.serviceWorker.getRegistration();
      await reg?.periodicSync?.unregister(tag);
      return "off";
    }
    const reg=await registration();
    await cache.put("/watched",Response.json({routes,version:crypto.randomUUID(),tamil:document.documentElement.lang==="ta"}));
    reg.active.postMessage(tag);
    if(!navigator.onLine) await reg.sync?.register(tag).catch(()=>{});
    try {
      await reg.periodicSync.register(tag,{minInterval:2*60*60*1000});
      return "periodic";
    } catch { return "open"; }
  });
  return pending;
}

export function monitorAlerts(){
  if(!navigator.serviceWorker || !window.Notification) return;
  const refresh=async()=>{
    if(Notification.permission!=="granted") return;
    const reg=await navigator.serviceWorker.getRegistration();
    reg?.active?.postMessage(tag);
  };
  refresh().catch(()=>{});
  const timer=setInterval(()=>refresh().catch(()=>{}),300000);
  const resume=()=>refresh().catch(()=>{});
  window.addEventListener("online",resume);
  window.addEventListener("pageshow",resume);
  return ()=>{
    clearInterval(timer);
    window.removeEventListener("online",resume);
    window.removeEventListener("pageshow",resume);
  };
}
