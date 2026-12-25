/* The website works again without the internet once it has been opened. New files are always asked for first. */
const NAME='rishipeetam-compass-VERSION', FILES=[/*FILES*/];
addEventListener('install',e=>{ e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES)).then(()=>skipWaiting())); });
addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('rishipeetam-compass-')&&x!==NAME).map(x=>caches.delete(x)))).then(()=>clients.claim())); });
addEventListener('fetch',e=>{ const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin) return;
  e.respondWith(fetch(e.request).then(r=>{ if(r.status===200){ const c=r.clone(); e.waitUntil(caches.open(NAME).then(k=>k.put(e.request,c))); } return r; }).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?caches.match('index.html'):Response.error()))); });
