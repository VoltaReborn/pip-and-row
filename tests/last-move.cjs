const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium,webkit}=require('playwright')
const host=require('./server.cjs')
const wk=process.env.WEBKIT==='1'
const browserType=wk?webkit:chromium

// Feed legal v1 logs to a disposable loopback origin. Each case starts
// immediately after the AI's turn, before another board action.
;(async()=>{
  const {blank,key,start,restore}=await import('../docs/store.js')
  const server=await host(process.argv[2]||'docs')
  const browser=await browserType.launch(wk?{}:{channel:'chrome'})
  fs.mkdirSync('private',{recursive:true})
  const errors=[]
  try{
    for(const [seed,cell,index,target,kind] of [[1,10,0,38,'place'],[3,48,2,1,'wild'],[4,57,2,57,'remove']]){
      const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},reducedMotion:'no-preference'})
      const page=await context.newPage()
      page.on('pageerror',e=>errors.push(e.message))
      page.setDefaultTimeout(5000)
      const act=a=>page.locator('[data-act="'+a+'"]')
      const tap=async a=>act(a).tap()
      const shot=async n=>page.screenshot({path:'private/'+(wk?'wk':'chrome')+'-move-'+n+'.png',animations:'disabled'})
      const data=blank()
      data.options.sound=false
      data.options.theme=kind==='remove'?'light':'dark'
      data.active=start([{team:0,name:'You',level:null},{team:1,name:'Bot 1',level:'Expert'}],2,seed,0)
      data.active.log=[{seat:0,move:{type:'play',index:0,cell},why:''},
        {seat:1,move:{type:'play',index,cell:target},why:'Test turn'}]
      const state=restore(data.active)
      assert.equal(state.last.kind,kind)
      await page.goto(server.url)
      await page.evaluate(([key,data])=>localStorage.setItem(key,JSON.stringify(data)),[key,data])
      await page.reload()
      await tap('resume')
      const marker=page.locator('.ai-mark'),tile=page.locator('[data-cell="'+target+'"]')
      const check=async()=>{
        assert.equal(await marker.count(),1)
        assert.ok(await tile.locator('.ai-mark').isVisible())
        assert.match(await tile.getAttribute('aria-label'),/last AI move/)
        assert.equal(await tile.locator('.chip').count(),kind==='remove'?0:1)
        assert.match(await act('locate').innerText(),kind==='remove'?/AI cleared/:/AI move/)
        assert.ok(await act('locate').evaluate(b=>b.scrollWidth<=b.clientWidth+1))
      }
      await check()
      await shot(kind)
      await tap('card-0')
      await check()
      await tap('locate')
      assert.equal(await page.locator('.view').getAttribute('data-zoom'),'1.75')
      assert.equal(await act('card-0').getAttribute('aria-pressed'),'true')
      assert.ok(await marker.evaluate(el=>{
        const a=el.getBoundingClientRect(),b=el.closest('.view').getBoundingClientRect()
        return a.x>=b.x && a.y>=b.y && a.right<=b.right && a.bottom<=b.bottom
      }))
      await shot(kind+'-zoom')
      await tap('fit')
      await tap('card-0')
      for(const [width,height] of [[320,568],[568,320],[844,390],[1024,768],[1366,768]]){
        await page.setViewportSize({width,height})
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
        await check()
        if(kind==='remove'||width===1024) await shot(kind+'-'+width)
      }
      await page.emulateMedia({reducedMotion:'reduce'})
      await tap('locate')
      assert.equal(await marker.evaluate(el=>getComputedStyle(el,'::before').animationName),'none')
      await tap('undo')
      assert.equal(await marker.count(),0)
      assert.equal(await act('locate').count(),0)
      await context.close()
    }
    assert.deepEqual(errors,[])
    console.log(browserType.name(),'verified AI placement, wild, removal, selection, locate, reduced motion, undo and 6 layouts')
  } finally {await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})
