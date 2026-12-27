const release='1.0.3-dcdb8bcc3f76cb25'
const files={
  "index.html": "3f3af5ab74f9f4039a4e079b8fa930c69e240573a3e35ac8188cf051679c8332",
  "app.js": "44e4eefcb7a2b86ac31bd84039c11f7a92a59e329532c3903cc2d58c14c55687",
  "board.js": "e32d30c067b94a513b080b3e986a56b3e787316ed33edd0b5fcdff6e443440ec",
  "menus.js": "84d4a0e63e33131d6babc4319d29ec5c77d70861a98d954f457aa197b0c65a57",
  "engine.js": "701a4dcfa989041f373e20a1a1cbd17663122c99912cca0e522d704acd26b388",
  "ai.js": "523480d9168b22cc5672a7e3cf89db1278bbc923aa8092c47a434bb6f9b25fc6",
  "store.js": "71796f0ace45ae35954ab27f7e3a7b2d3b390f319a9d7a64362be934baf94f3f",
  "feedback.js": "96cf628c0cbf316e994ad935a5a7c5a578543b7991e208f69c471519c485bd79",
  "art.js": "6d024f96ef3fdd6459e91e23c7c38145aae1d48357a2e737a452c8f0be8a94c7",
  "boot.js": "2456b29d7ae23ffe4b14906004a85ccc0a4bf85f0dfff2c38c85ebbb3138d187",
  "style.css": "a7420906339d4387ea02064b529e65e3d4ab7a68ddae254463bf17d59accb973",
  "felt.svg": "97b59f65f800d8ec76458540087b00877272e2e2836443263248927ef675a46c",
  "manifest.webmanifest": "7898e438c94e65d55b7f9476086557df3d71c583b770841a5443f1ef5a27af9e",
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
    if(file==='index.html') return new Response('<title>Sequence</title><main><h1>Sequence</h1><p>Reconnect and reload to restore offline play.</p><a href="./">Retry</a></main>',{headers:{'Content-Type':'text/html'}})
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
