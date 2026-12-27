// Opens from the copy on the phone at once, signal or not, and fetches any newer version for the next opening.
const CACHE='gym-log',FILES=['./','store.js','manifest.webmanifest','icon-tint-180.png','icon-tint-192.png','icon-tint-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const key=e.request.mode==='navigate'?new URL('./',self.registration.scope).href:u.origin+u.pathname;
  e.respondWith((async()=>{const c=await caches.open(CACHE),old=await c.match(key);
    const fresh=fetch(key,{cache:'no-cache'}).then(async r=>{if(r.ok)await c.put(key,r.clone());return r});
    if(old){e.waitUntil(fresh.catch(()=>{}));return old}
    return fresh})())});
