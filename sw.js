// 앱 파일은 항상 최신을 먼저 받고, 인터넷이 없을 때만 보관해 둔 파일로 엽니다. 기록은 여기 담지 않습니다.
const CACHE='growth-2027-v1.00';
const FILES=['./','index.html','store.js','app.js','supabase.js','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
// 같은 주소(github.io)의 다른 앱 보관함은 지우지 않습니다.
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('growth-2027')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(CACHE).then(x=>x.put(e.request,c)))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('index.html'):Response.error()))));
});
