const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const {chromium}=require('playwright')
const host=require('./server.cjs')
const base=process.argv[2]||'docs',key='pip-and-row:table:v1'
;(async()=>{
 fs.mkdirSync('private',{recursive:true})
 const previous=process.argv[3]||fs.mkdtempSync('private/predecessor-')
 if(!process.argv[3]){
   fs.cpSync(base,previous,{recursive:true})
   const file=path.join(previous,'index.html')
   fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('<title>','<title>Earlier '))
   execFileSync(process.execPath,['tools/worker.mjs',previous])
 }
 const release=dir=>fs.readFileSync(path.join(dir,'sw.js'),'utf8').match(/const release='([^']+)'/)[1]
 const oldRelease=release(previous),newRelease=release(base)
 assert.notEqual(oldRelease,newRelease)
 const server=await host(previous)
 const b=await chromium.launch({channel:'chrome'})
 try{
  const c=await b.newContext()
  const p=await c.newPage()
  p.setDefaultTimeout(9000)
  const tap=a=>p.locator('[data-act="'+a+'"]').click()
  const saved=()=>p.evaluate(k=>localStorage.getItem(k),key)
  const change=async(dir,expect)=>{
    server.dir=dir
    const state=await p.evaluate(async()=>{
      const r=await navigator.serviceWorker.ready
      await r.update()
      const w=r.installing||r.waiting
      if(!w) return 'none'
      if(w.state==='installing') await new Promise(resolve=>w.addEventListener('statechange',resolve,{once:true}))
      return w.state
    })
    assert.equal(state,expect)
  }
  await p.goto(server.url)
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await p.evaluate(()=>caches.open('other-project-cache'))
  await tap('settings');await tap('felt-3');await tap('close')
  await tap('local');await tap('deal')
  const reveal=async()=>{
    await p.locator('[data-act=reveal]').waitFor()
    assert.equal(await p.locator('.draw-badge').count(),0)
    await tap('reveal')
  }
  const slots=[]
  for(let i=0;i<2;i++){
    await reveal()
    assert.equal(await p.locator('.draw-badge').count(),0)
    const card=p.locator('.card:not(:has(small)), .card:has-text("Wild")').first()
    slots.push(await card.getAttribute('data-act'))
    await card.click()
    await p.locator('.eligible').first().click()
    if(await p.locator('[data-act=place]').count()) await tap('place')
  }
  await reveal()
  const original=await saved()
  const oldKeys=await p.evaluate(()=>caches.keys())
  const other=await c.newPage()
  await other.goto(server.url)
  assert.ok(oldKeys.some(k=>k.endsWith(oldRelease)))
  server.bad='ai.js'
  await change(base,'redundant')
  assert.deepEqual(await p.evaluate(()=>caches.keys()),oldKeys)
  await c.setOffline(true)
  await p.reload()
  await tap('resume')
  await reveal()
  await c.setOffline(false)
  server.bad=null
  await change(base,'installed')
  const apply=async(...pages)=>{
    await Promise.all([...pages.map(page=>page.waitForEvent('load')),tap('apply')])
  }
  await tap('menu');await tap('settings');await tap('update')
  await apply(p,other)
  assert.equal(await p.title(),'Sequence')
  assert.equal(await other.title(),'Sequence')
  await tap('resume')
  await reveal()
  assert.equal(await p.locator('.draw-badge').count(),1)
  assert.ok(await p.locator('[data-act="'+slots[0]+'"] .draw-badge').isVisible())
  assert.equal(await saved(),original)
  const keys=await p.evaluate(()=>caches.keys())
  assert.equal(keys.length,2)
  assert.ok(keys.includes('other-project-cache'))
  const activeKey=keys.find(k=>k.startsWith('pip-and-row:'))
  assert.ok(activeKey.endsWith(newRelease))
  assert.ok(!oldKeys.includes(activeKey))
  await p.evaluate(async k=>{const c=await caches.open(k);await c.delete('art.js')},activeKey)
  await p.reload()
  await tap('resume')
  assert.ok(await p.evaluate(async k=>!!(await (await caches.open(k)).match('art.js')),activeKey))
  await c.setOffline(true)
  await p.reload()
  await tap('resume')
  await reveal()
  assert.ok(await p.locator('[data-act="'+slots[0]+'"] .draw-badge').isVisible())
  assert.equal(await saved(),original)
  await c.setOffline(false)
  await other.close()
  await change(previous,'installed')
  await tap('menu');await tap('settings');await tap('update');await apply(p)
  assert.ok((await p.evaluate(()=>caches.keys())).some(k=>k.endsWith(oldRelease)))
  await tap('resume')
  await reveal()
  assert.equal(await saved(),original)
  console.log('Rejected partial release, kept prior cache offline, updated two tabs, restored evicted asset, preserved unrelated cache, reused saved game and rolled back.')
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})
