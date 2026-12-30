self.addEventListener('install',e=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin!==location.origin||!u.pathname.startsWith('/assets/')||e.request.method!=='GET')return
 e.respondWith(caches.open('calendar-static-v1').then(async c=>{
  const saved=await c.match(e.request); if(saved)return saved
  const res=await fetch(e.request)
  if(res.ok&&!res.redirected&&!res.headers.get('content-type')?.includes('html'))await c.put(e.request,res.clone())
  return res
 }))
})
