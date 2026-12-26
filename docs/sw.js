const release='1.0.0-4f4e811c079a1c56'
const files={
  "index.html": "a0d09cb26867a95834a46fa0d7f324de46e5f50e86c00568282608bbaa93fdec",
  "app.js": "fb23c15047d730e3a06e11a965e7b2712eaa56cb0f8eec18f83896d0559aa794",
  "board.js": "184fdc386304ce4025aaa9cfad04b0e7072ceaeee5884a31c8805f90606654d7",
  "menus.js": "ed80bceb0fc9f8503416b18f890ab59e2bce81bd792f1eb9c0e2f9d95905a101",
  "engine.js": "1d1c5ec0d70e0bbcbe456940dcd611653e41ae553475df710302888e717b3b88",
  "ai.js": "523480d9168b22cc5672a7e3cf89db1278bbc923aa8092c47a434bb6f9b25fc6",
  "store.js": "3dc22eada351da7a198cfd4ce28f48c95f73b52c315636ae975ebdc6a03f8181",
  "feedback.js": "96cf628c0cbf316e994ad935a5a7c5a578543b7991e208f69c471519c485bd79",
  "art.js": "aa58f1a39da76b2d5c00f2c42ca9927ac59af9e0da64c6f894a5e5694af7c5bf",
  "boot.js": "2456b29d7ae23ffe4b14906004a85ccc0a4bf85f0dfff2c38c85ebbb3138d187",
  "style.css": "af7ced73f6dcd86124679d46ba451a9a6ef1938af2bcd9de785cc9f731af5958",
  "felt.svg": "97b59f65f800d8ec76458540087b00877272e2e2836443263248927ef675a46c",
  "manifest.webmanifest": "32df97205ab05cc7460ae0baaeb7e88b32aeca1b6da2c00f6c63289722a55c13",
  "icon-180.png": "3e314fd3de3ad4fe517cf0543981aabb456e173d6c8bac8a90141affeeef4d2f",
  "icon-192.png": "441fe559fa53196fea30080f907af68e5c8c4ee70dd0f9642f8443d4f0af3f41",
  "icon-512.png": "5e49262d4331b60f216f8c9c969e495390ab752c411063b82075f388a5229c80",
  "fraunces.woff2": "108c2482d472df275a8e92064d6cb0e8bc60e15d89c36b87f42c9172ee98ec51",
  "dm-sans.woff2": "b5f52e5eba8007b16858c9ef7768bbc3aa6a63e8a516ff2a940fe7b0d29ef82b",
  "fraunces-OFL.txt": "bdf4c22802eaf804f998195871c6b8938aac2ac14b2d78a8bd66a6f1eced833b",
  "dm-sans-OFL.txt": "2af94f4fb533be8fa23282eb33e08ca311ddf47c2f32777e2040b282deeec65c"
}
const root=self.registration.scope
const prefix='pip-and-row:'+root+':'
const cacheName=prefix+release
const pending=new Map()

// A deployment may reach the CDN one file at a time. Stay on the old
// version if even one response belongs to a different build.
async function download(file) {
  const url=new URL(file,root)
  const response=await fetch(url,{cache:'no-store',redirect:'error'})
  if(!response.ok) throw Error(file)
  const bytes=await response.clone().arrayBuffer()
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
  if(hex!==files[file]) throw Error('Releasing '+file)
  return response
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const all=await Promise.all(Object.keys(files).map(async file=>[new URL(file,root).href,await download(file)]))
  const cache=await caches.open(cacheName)
  await Promise.all(all.map(([url,response])=>cache.put(url,response)))
})()))
self.addEventListener('message',e=>{
  if(e.data==='activate') e.waitUntil(self.skipWaiting())
})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await self.clients.claim()
  for(const name of await caches.keys()) if(name.startsWith(prefix)&&name!==cacheName) await caches.delete(name)
})()))
async function cached(file){
  const url=new URL(file,root).href
  const cache=await caches.open(cacheName)
  const match=await cache.match(url)
  if(match) return match
  if(!pending.has(file)) pending.set(file,download(file).then(async response=>{
    await cache.put(url,response.clone())
    return response
  }).finally(()=>pending.delete(file)))
  try {return (await pending.get(file)).clone()}
  catch {
    if(file==='index.html') return new Response('<main><h1>Pip &amp; Row</h1><p>Reconnect and reload to restore offline play.</p><a href="./">Retry</a></main>',{headers:{'Content-Type':'text/html'}})
    return Response.error()
  }
}
self.addEventListener('fetch',event=>{
  const {request}=event
  const url=request.url.split('?')[0]
  if(request.method!=='GET'||!url.startsWith(root)) return
  const file=url.slice(root.length)||'index.html'
  if(Object.hasOwn(files,file)) event.respondWith(cached(file))
})
