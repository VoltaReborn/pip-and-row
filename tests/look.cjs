const {chromium}=require('playwright'),host=require('./server.cjs')
;(async()=>{
 const server=await host(process.argv[2]||'docs')
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage({hasTouch:true,isMobile:true})
 p.on('pageerror',e=>console.error(e));p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
 p.setDefaultTimeout(3000)
 await p.goto(server.url)
 await p.evaluate(()=>document.fonts.ready)
 const shots=async(name,sizes)=>{
 for(const [width,height] of sizes){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(350)
   await p.screenshot({path:'private/'+name+width+'.png',animations:'disabled'})
 }}
 const sizes=[[390,844],[1366,768],[844,390],[320,568],[768,1024]]
 await shots('home',sizes)
 const click=act=>p.locator('[data-act="'+act+'"]').tap()
 await click('solo')
 await shots('setup',[[390,844]])
 await click('deal')
 await shots('board',sizes)
 await click('card-0')
 await shots('aim',[[390,844]])
 await p.locator('.eligible').first().tap({timeout:1000}).catch(()=>{})
 await p.waitForTimeout(1500)
 await shots('played',[[390,844],[1200,860]])
 console.log(await p.evaluate(async()=>[...await caches.keys()]))
 }finally{await browser.close();server.close()}
})()
