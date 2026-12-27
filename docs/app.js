import {BOARD,createGame,kind,reason,moves,play} from './engine.js'
import {chooseMove} from './ai.js'
import {openTable,start,restore,finish,undo,key} from './store.js'
import {home,settings,setup,statistics,tool,title,btn,row,rules,esc,trim} from './menus.js'
import {face,chip,icon,cardName,notation,felts} from './art.js'
import {drawBoard,mountBoard,coord,markedMove} from './board.js'
import {feedback,unlock} from './feedback.js'

const version='1.0.3'
const $=s=>document.querySelector(s)
const app=$('#app'),panel=$('#panel')
let storage
try {storage=window.localStorage} catch {}
const store=openTable(storage),data=store.data,o=data.options
let game=null,board=null,selected=null,proposed=null,hidden=false,lesson=0,config,dialog='',registration
let timer,messageTimer,conflict=false,offline='Preparing offline play…',entry,moveHint=''
const current=()=>game.players[game.turn]
const solo=()=>!!game.players[1].level
const ended=()=>game.winner!==null
const sound=type=>feedback(o,type)
const primary=(action,txt)=>btn(action,txt,'primary wide')
function warning(msg) {
  $('#warning').textContent=msg
  $('#warning').hidden=!msg
}
function save(){
  const result=store.write(data)
  if(result==='changed') return stale()
  warning(result==='saved'?'':'Temporary game · This browser could not save your changes.')
}
function stale(){
  conflict=true
  clearTimeout(timer)
  show('conflict','Table changed','<p>This game was updated in another tab. Reload to use the latest save.</p>',primary('reload','Reload'))
}
window.addEventListener('storage',e=>{if(e.key===key||e.key===null) stale()})
function theme(){
  document.documentElement.dataset.theme=o.theme
  document.documentElement.classList.toggle('still',!o.motion)
  const [,c,d,b,l,m]=felts[o.felt],dark=o.theme==='dark'
  const style=document.documentElement.style
  style.setProperty('--light',dark?c:l)
  style.setProperty('--deep',dark?d:m)
  style.setProperty('--felt',`color-mix(in srgb, var(--light) 72%, var(--deep))`)
  style.setProperty('--backing',b)
  style.setProperty('--panel',dark?`color-mix(in srgb, ${c} 48%, ${d})`:`color-mix(in srgb, ${l} 46%, #fffcf3)`)
  $('meta[name=theme-color]').content=dark?d:m
}
function toast(msg) {
  const el=$('#notice')
  if(panel.open) panel.append(el)
  else document.body.append(el)
  clearTimeout(messageTimer)
  el.textContent=msg
  el.classList.add('show')
  messageTimer=setTimeout(()=>el.classList.remove('show'),3000)
}
function show(id,label,body='',foot='',preserve=false){
  if(conflict && id!=='conflict') return
  clearTimeout(timer)
  const y=preserve?$('.content')?.scrollTop:0,focus=preserve?document.activeElement?.dataset.act:null
  dialog=id
  if(panel.contains($('#notice'))) document.body.append($('#notice'))
  panel.className=id
  panel.innerHTML=`<header><h2 id="title">${label}</h2>${id==='conflict'?'':tool('close','close','Close')}</header>
      <div class="content">${body}</div>${foot?'<footer>'+foot+'</footer>':''}`
  if(!panel.open) panel.showModal()
  if(focus) panel.querySelector(`[data-act="${focus}"]`)?.focus({preventScroll:true})
  else panel.querySelector('button')?.focus({preventScroll:true})
  $('.content').scrollTop=y||0
}
function dismiss() {
  if(conflict) return
  if(panel.contains($('#notice'))) document.body.append($('#notice'))
  panel.close()
  dialog=''
  schedule()
}
function close() {
  if(dialog==='replace') return configure()
  if(['abandon','restart'].includes(dialog)) return menu()
  if(dialog==='install') return options()
  dismiss()
}
panel.oncancel=e=>{e.preventDefault();close()}
panel.onclick=e=>{if(e.target===panel){
  const r=panel.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) close()
}}
function landing(){
  clearTimeout(timer)
  $('#notice').classList.remove('show')
  board?.destroy()
  game=board=entry=null
  lesson=0
  hidden=false
  dismiss()
  app.innerHTML=home(data)
}
function options(preserve=false){show('settings','Settings',settings(o,offline,version),'',preserve)}
function configure(preserve=false){
  show('setup',config.solo?'Single player':'Pass & play',setup(config,o),primary('deal','Deal cards '+icon('right')),preserve)
}
function menu() {
  show('menu','Game menu',
    `<p class="hint">${solo()?game.players[1].level+' AI':'Pass & play'} · ${game.players.length} players · First to ${game.goal}</p>`+
    row('rules','book','Rules')+row('settings','gear','Settings')+row('history','layers','Move history')+
    (ended()?row('again','restart','Play again'):row('restart','restart','Restart game')+row('abandon','flag','Abandon game'))+
    row('home','home',ended()?'Home':'Save & go home'),primary('close','Back to board'))
}
const sideName=t=>game.players.filter(p=>p.team===t).length>1?'Team '+(t+1):game.players.find(p=>p.team===t).name
function result() {
  if(lesson) return show('victory','You’ve got it!',
    icon('trophy')+'<p>The corner and your four chips made a protected line. In a full game you’ll take turns and draw automatically.</p>'+trim,
    primary('home','Back to home'))
  const {winner,lines,ply}=game
  const win=winner===-1?'It’s a draw':solo()&&winner===0?'You win!':esc(sideName(winner))+' wins!'
  const count=lines.filter(l=>l.team===winner).length
  show('victory',win,`${winner===-1?trim:icon('trophy')}<p>${winner===-1?'No moves remain.':count+' protected line'+(count===1?'':'s')+' · '+ply+' turns'}</p>
  <div class="results">${sides().map(t=>`<div>${chip(t,o.palette)}${esc(sideName(t))}<b>${lines.filter(l=>l.team===t).length}</b></div>`).join('')}</div>`,
    primary('again','Play again')+btn('close','View board','plain')+btn('home','Home','plain'))
}
function deal(players,goal,starter) {
  entry=start(players,goal,crypto.getRandomValues(new Uint32Array(1))[0],starter)
  data.active=entry
  save()
  if(!conflict) begin()
}
function begin(){
  clearTimeout(timer)
  lesson=0
  entry=data.active
  game=restore(entry)
  hidden=!solo()
  selected=null
  moveHint=''
  table()
}
function table(){
  board?.destroy()
  app.innerHTML=`<div class="table">
   <header class="bar">${lesson?tool('home','close','Exit tutorial'):tool('menu','menu','Game menu')}
     <b>${lesson?'Learn to play':title}</b><div>${!lesson&&solo()?tool('undo','undo','Undo last turn'):''}${tool('rules','book','Rules')}</div>
   </header>
   <div class="score"></div>
   <div class="frame"><div class="view"><div class="surface">
     <div class="matrix" role="group" aria-label="Card board"></div>
     <svg class="threads" viewBox="0 0 100 100" aria-hidden="true"></svg>
   </div></div></div>
   <div class="controls"><span id="pile"></span><div class="zoom">
    ${tool('minus','minus','Zoom out')}${btn('fit','100%','','title="Reset zoom" aria-label="Reset zoom"')}${tool('plus','plus','Zoom in')}
   </div><div class="last"></div></div>
   <section class="rack">
     <div id="status" aria-live="polite"></div>
     <div class="hand"></div>
   </section>
   <div class="curtain" hidden></div>
  </div>`
  board=mountBoard($('.view'),tap)
  render()
  dismiss()
}
function sides(){return [...new Set(game.players.map(p=>p.team))]}
function moveControl(){
  if(lesson) return btn('home','Exit')
  const move=markedMove(game)
  if(move?.type!=='play'){
    const text=!move?'Turn '+(game.ply+1):move.type==='pass'?'Passed':'Exchanged'
    return btn('history',text,'','aria-label="Move history"')
  }
  const player=game.players[move.player],cleared=move.kind==='remove'
  const label=player.name+(cleared?' removed a chip from ':' placed a chip on ')+cardName(BOARD[move.cell])+' at '+coord(move.cell)
  const details=notation(move.card)+' · '+coord(move.cell)
  const tag=cleared?'AI cleared':'AI move'
  const content=player.level?`<span>${icon('locate')}${tag}</span><b>${details}</b>`:details
  return btn('locate',content,player.level?'find-ai':'',`title="${esc(label)}" aria-label="Find last move. ${esc(label)}"`)
}
function render(animate=false){
  const {lines,goal,ply,turn,hands,last,deck}=game
  const player=current(),seat=solo()?0:turn
  const hand=hands[seat],legal=moves(game),card=hand[selected]
  const blocked=hidden||ended()||!!player.level
  const plays=legal.filter(m=>m.index===selected && m.type==='play')
  const trade=card && legal.some(m=>m.index===selected && m.type==='exchange')
  const targets=!card||blocked?null:new Set(plays.map(m=>m.cell))
  if(selected===null) proposed=null
  const hint=lesson?(lesson===1?1:lesson===2?3:lesson===4?4:null):proposed
  const score=sides().map(t=>{
    const score=lines.filter(l=>l.team===t).length
    return `<div class="side ${t===player.team?'active':''}">${chip(t,o.palette)}<span>${esc(sideName(t))}</span><b>${score}<small>/${goal}</small></b></div>`
  }).join('')
  $('.score').innerHTML=score
  $('.score').dataset.size=sides().length
  drawBoard($('.surface'),game,o.palette,targets,hint,animate&&o.motion)
  $('#pile').innerHTML=lesson?'Step '+lesson+' / 4':icon('layers')+deck.length+'<span> left</span>'
  $('.last').innerHTML=moveControl()
  const un=$('[data-act=undo]')
  if(un) un.disabled=ended()||!entry?.log.some(e=>e.seat===0)
  const pass=legal[0]?.type==='pass'
  const waiting=player.level
  let heading=solo()&&!waiting?'Your turn':esc(player.name)+(waiting?' is thinking…':'’s turn')
  let hintText=moveHint||'Select a card to play'
  const why=o.explain && !lesson && entry?.log.at(-1)?.why
  let action=''
  if(waiting) hintText=waiting+' AI · '+(player.team===0?'Teammate':'Opponent')
  else if(pass){hintText='No legal moves left';action=btn('pass','Pass','mini')}
  else if(card) {
    if(trade) {hintText='Both spaces are taken';action=btn('exchange',icon('swap')+'Exchange','mini')}
    else if(!plays.length) hintText=kind(card)==='remove'?'No unprotected rival chips':reason(game,{type:'exchange',index:selected})
    else if(proposed!==null) {hintText='Wild on '+notation(BOARD[proposed])+' · '+coord(proposed);action=btn('place','Place','mini')}
    else hintText=kind(card)==='wild'?'Choose a space · Pinch to zoom':kind(card)==='remove'?'One eye · Remove a rival chip':'Tap a highlighted '+notation(card)
  } else if(why) hintText=esc(why)
  else if(legal.some(m=>m.type==='exchange')) hintText='A dead card can be exchanged'
  if(lesson) {
    heading=['','Match a card','Remove a chip','Trade a dead card','Finish a line'][lesson]
    hintText=['',card?'Tap the 4♥︎ beside the top left star.':'Pick the 4♥︎ in your hand.',
      card?'Tap the rival chip on 9♦︎ in the top row.':'Choose the one-eyed Jack, J♠︎.',
      card?'Exchange the queen and keep your turn.':'Both Q♥︎ spaces are taken. Select Q♥︎.',
      proposed!==null?'Tap Place to complete your line.':card?'Fill the top row gap on 3♠︎. The star counts!':'Choose the wild two-eyed Jack, J♣︎.'][lesson]
  }
  if(ended()){heading='Game over';hintText='';action=btn('result','Results','mini')}
  $('#status').innerHTML=`<div><strong>${heading}</strong><span>${hintText}</span></div>${action}`
  const holder=$('.hand')
  const nextHand=hidden||ended()?'':hand.map((c,i)=>{
    const k=kind(c),dead=!blocked&&k==='place'&&!legal.some(m=>m.index===i&&m.type==='play')
    const label=k==='place'?(dead?'Dead':''):k==='wild'?'Wild':'Remove'
    const fresh=game.drawn[seat]===i
    const aria=cardName(c)+(fresh?', newly drawn':'')+(label?', '+label:'')
    const badge=fresh?'<span class="draw-badge" aria-hidden="true">NEW</span>':''
    return btn('card-'+i,badge+face(c,true)+(label?`<small>${label}</small>`:''),fresh?'card fresh':'card',
      `aria-label="${aria}" aria-pressed="${i===selected}" ${blocked?'disabled':''}`)
  }).join('')
  const markup=document.createElement('template')
  markup.innerHTML=nextHand
  const incoming=[...markup.content.children]
  while(holder.childElementCount>incoming.length) holder.lastElementChild.remove()
  for(const [i,button] of incoming.entries()){
    const old=holder.children[i]
    if(old && old.getAttribute('aria-label')===button.getAttribute('aria-label')){
      old.disabled=button.disabled
      old.setAttribute('aria-pressed',String(selected===i))
    } else {
      if(animate && i===game.drawn[seat] && last?.player===seat) button.classList.add('dealt')
      if(old) old.replaceWith(button)
      else holder.append(button)
    }
  }
  const cover=$('.curtain')
  cover.hidden=!hidden
  $('.table').classList.toggle('conceal',hidden)
  for(const el of $('.table').children) if(el!==cover) el.inert=hidden
  cover.innerHTML=hidden?`<div>${chip(player.team,o.palette)}<p>Pass the device to</p><h2>${esc(player.name)}</h2>
    <p>${sides().length===game.players.length?'Turn '+(ply+1):'Team '+(player.team+1)+' · Turn '+(ply+1)}</p>
    ${primary('reveal','Show my hand')}${btn('home','Save & go home','plain')}</div>`:''
}

function tutorial(n){
  lesson=n
  hidden=false
  selected=null
  game=createGame({players:[{name:'You',team:0,level:null},{name:'Rival',team:1,level:null}],goal:1,seed:1})
  game.hands[0]=[n>1?'5S':'4H',n>2?'7D':'JS',n>3?'AS':'QH','JC']
  if(n>1) game.drawn[0]=n-2
  if(n>1) game.board[1]=0
  game.board[2]=0
  if(n<=2) game.board[3]=1
  if(n===4) game.board[3]=0
  game.board[32]=game.board[58]=1
  game.board[73]=0
  game.board[69]=1
  game.board[46]=1
  if(n===1) table()
  else render()
}
function pick(i) {
  if(!game||hidden||ended()||current().level||!game.hands[game.turn][i]) return
  if(lesson&&i!==lesson-1) return toast('Try '+cardName(game.hands[0][lesson-1])+' for this step.')
  selected=selected===i?null:i
  $('#notice').classList.remove('show')
  proposed=null
  moveHint=''
  sound('card')
  render()
}
function tap(cell){
  if(!game||panel.open||hidden||conflict||ended()||current().level) return
  unlock(o)
  if(selected===null&&game.board[cell]!==null) return toast(cardName(BOARD[cell])+' · '+sideName(game.board[cell])+($('#app [data-cell="'+cell+'"]').classList.contains('locked')?' · Protected':''))
  if(selected===null) return toast(BOARD[cell]==='*'?'Corners are free for every side.':'Select a card from your hand first.')
  if(kind(game.hands[game.turn][selected])==='wild'){
    const msg=reason(game,{type:'play',index:selected,cell})
    if(msg) return toast(msg)
    if(lesson&&cell!==4) return toast('Try the marked 3 of spades.')
    proposed=cell
    render()
    return
  }
  commit({type:'play',index:selected,cell})
}
function commit(move,why=''){
  if(ended() || hidden || conflict || panel.open) return
  const msg=reason(game,move)
  if(msg) return toast(msg)
  if(lesson && (lesson===3?move.type!=='exchange':move.cell!==[null,1,3,null,4][lesson])) return toast('Use the marked space for this lesson.')
  const prev=game
  $('#notice').classList.remove('show')
  game=play(game,move)
  selected=null
  sound(ended()?'win':move.type==='exchange'?'card':game.last.kind==='remove'?'remove':'chip')
  if(!lesson){
    entry.log.push({seat:prev.turn,move,why})
    if(ended()) finish(data,game)
    save()
    if(conflict) return
  }
  moveHint=move.type==='exchange'?'New card drawn · Play your turn':''
  if(lesson&&lesson<4){
    const text=['','A match! You placed a chip.','One-eyed Jacks clear rival chips.','You kept your turn.'][lesson]
    tutorial(lesson+1)
    toast(text)
    return
  }
  hidden=!lesson&&!solo()&&!ended()&&game.turn!==prev.turn
  if(move.type==='play') board.step(0)
  render(true)
  if(ended()) {
    const finalGame=game
    timer=setTimeout(()=>{if(game===finalGame && !panel.open) result()},o.motion?800:100)
  } else {
    if(game.lines.length>prev.lines.length) toast(escLine(prev))
    schedule()
  }
}
function escLine(prev){return (solo()&&prev.turn===0?'You':prev.players[prev.turn].name)+' completed a line!'}
function schedule(){
  clearTimeout(timer)
  if(!game||lesson||hidden||panel.open||conflict||document.hidden||ended()||!current().level) return
  const expected=game
  timer=setTimeout(()=>{
    if(expected!==game||panel.open||document.hidden||conflict) return
    const {move,explanation}=chooseMove(game)
    commit(move,explanation)
  },[2000,950,260][o.speed])
}
function history(){
  const rows=entry.log.map(({seat,move,why},i)=>{
    const c=game.discard[entry.log.slice(0,i).filter(e=>e.move.type!=='pass').length]
    const label=move.type==='play'?notation(c)+(kind(c)==='remove'?' removed at ':' on ')+coord(move.cell):move.type==='exchange'?'Traded '+notation(c):'Passed'
    return `<div class="move"><b>${esc(game.players[seat].name)}</b> · ${label}${o.explain&&why?'<small>'+esc(why)+'</small>':''}</div>`
  }).reverse().join('')
  show('history','Move history',rows||'<p>The first card hasn’t been played yet.</p>')
}
function install(){
  show('install','Install game',
   '<h3>iPhone or iPad</h3><p>Open the game in Safari. Tap Share, then Add to Home Screen. If offered, turn on Open as Web App and tap Add.</p><h3>Desktop or Android</h3><p>Use Install in your browser menu or address bar.</p><p>Open once while online and check Settings for “Ready offline”. The installed app may have separate saves.</p>',
   window.installPrompt?primary('prompt','Install now'):'')
}
function act(action) {
  if(conflict&&action!=='reload') return
  const [op,a,b]=action.split('-')
  if(['theme','felt','speed','toggle','sound','color'].includes(op)){
    if(op==='theme') o.theme=a
    if(op==='felt') o.felt=+a
    if(op==='speed') o.speed=+a
    if(op==='toggle') o[a]=!o[a]
    if(op==='sound') o.sound=!o.sound
    if(op==='color'){
      const j=o.palette.indexOf(+b)
      if(j!==-1) o.palette[j]=o.palette[a]
      o.palette[a]=+b
    }
    theme()
    save()
    unlock(o)
    if(a==='sound'||op==='sound'||a==='haptics') sound('chip')
    if(game) render()
    else app.innerHTML=home(data)
    if(dialog==='settings') options(true)
    return
  }
  switch(op) {
    case 'reload': location.reload();break
    case 'new': show('new','New game',row('solo','bot','Single player')+row('local','people','Pass & play'));break
    case 'solo': case 'local':
      config={solo:op==='solo',level:'Medium',n:2,sides:2,goal:2,names:[]}
      configure();break
    case 'level':config.level=a;configure(true);break
    case 'seats':case 'sides':
      if(op==='seats'){config.n=+a;config.sides=+a>=4?2:+a}
      else config.sides=+a
      config.goal=config.sides===2?2:1
      configure(true);break
    case 'goal':config.goal=+a;configure(true);break
    case 'deal':
      if(data.active) return show('replace','Replace saved game?','<p>Dealing a new hand ends the current game without counting it in your statistics.</p>',primary('start','Replace & deal')+btn('close','Cancel','plain'))
      return act('start')
    case 'start':
      deal(Array.from({length:config.n},(_,i)=>({
        name:config.solo?(i===0?'You':'Bot '+i):config.names[i]?.trim()||'Player '+(i+1),
        level:config.solo&&i?config.level:null,team:i%config.sides
      })),config.goal)
      sound('card')
      break
    case 'resume':begin();break
    case 'settings':options();break
    case 'stats':show('stats','Statistics',statistics(data));break
    case 'how':show('how','How to play',btn('tutorial',icon('tutorial')+' Play the tutorial','primary wide')+rules);break
    case 'rules':show('rules','Rules',rules,primary('close','Back to board'));break
    case 'tutorial':tutorial(1);break
    case 'history':history();break
    case 'locate':{
      const {cell,player,kind:k}=markedMove(game)
      board.locate(cell)
      toast(game.players[player].name+(k==='remove'?' cleared ':' played on ')+cardName(BOARD[cell]))
      break
    }
    case 'place':if(proposed!==null) commit({type:'play',index:selected,cell:proposed});break
    case 'card':pick(+a);break
    case 'exchange':commit({type:'exchange',index:selected});break
    case 'pass':commit({type:'pass'});break
    case 'menu':menu();break
    case 'result':result();break
    case 'home':landing();break
    case 'close':close();break
    case 'reveal':hidden=false;render();sound('card');break
    case 'restart':case 'abandon':
      show(op,op==='restart'?'Restart game?':'Abandon game?',
        '<p>This table will be cleared without affecting statistics.'+(op==='restart'?' The next player in rotation will start the new deal.':'')+'</p>',
        primary(op==='restart'?'again':'clear',op==='restart'?'Restart':'Abandon')+btn('close','Cancel','plain'));break
    case 'clear':data.active=null;save();landing();break
    case 'again':deal(game.players,game.goal,((entry.starter??0)+1)%game.players.length);break
    case 'undo':{
      if(!solo()||ended()||lesson) return
      const previous=undo(entry)
      if(!previous) return
      clearTimeout(timer)
      data.active=entry=previous
      game=restore(entry)
      save()
      selected=null
      moveHint='Turn undone · Select a card'
      board.step(0)
      render()
      break
    }
    case 'plus':case 'minus':case 'fit':board.step(op==='fit'?0:op==='plus'?1:-1);break
    case 'install':install();break
    case 'prompt':window.installPrompt?.prompt();window.installPrompt=null;dismiss();break
    case 'update':checkUpdate();break
    case 'apply':registration?.waiting?.postMessage('activate');break
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-act]')
  if(!button||button.disabled||!button.isConnected) return
  unlock(o)
  act(button.dataset.act)
})
document.addEventListener('input',e=>{
  if(e.target.matches('[data-seat]')) config.names[e.target.dataset.seat]=e.target.value
})
document.addEventListener('keydown',e=>{
  if(panel.open||!game||hidden||e.altKey||e.metaKey||e.ctrlKey||e.repeat) return
  if(e.key==='Escape'){
    if(selected!==null) {selected=null;render()}
    else if(!lesson) menu()
    else landing()
  }
  if(/^[1-7]$/.test(e.key)){
    unlock(o)
    pick(+e.key-1)
    if(selected!==null) {
      const target=$('.eligible')||$('.tile')
      $('.tile[tabindex="0"]').tabIndex=-1
      target.tabIndex=0
      board.step(0)
      target.focus({preventScroll:true})
    }
  }
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&game&&!solo()&&!lesson&&!ended()){
    selected=null
    hidden=true
    render()
  }
  schedule()
  if(!document.hidden) registration?.update().catch(()=>{})
})

function updateReady(){
  if(!registration?.active || !navigator.serviceWorker.controller ||
     registration.waiting?.state!=='installed'||registration.waiting===registration.active) return
  offline='Update available'
  if(!game&&!panel.open) offer()
  else if(dialog==='settings') options(true)
}
function offer(){
  show('upgrade','Update ready','<p>Reload to use the latest version. Your game is saved on this device.</p>',primary('apply','Update & reload')+btn('close','Later','plain'))
}
async function checkUpdate(){
  if(!registration) return toast('Connect and reopen to set up offline play.')
  if(registration.waiting) return offer()
  try {
    await registration.update()
    if(registration.waiting) offer()
    else toast(registration.installing?'Downloading update…':'You have the current version.')
  } catch {toast('Couldn’t check. Try again when online.')}
}
async function setupOffline(){
  if(!('serviceWorker' in navigator)){offline='Offline mode unavailable';return}
  const sw=navigator.serviceWorker
  let seen=!!sw.controller
  sw.addEventListener('controllerchange',()=>{
    if(seen) location.reload()
    seen=true
  })
  try {
    registration=await sw.register('./sw.js',{updateViaCache:'none'})
    function watch(){
      const w=registration.installing
      w?.addEventListener('statechange',()=>{
        if(w.state==='installed'&&sw.controller) updateReady()
        if(w.state==='redundant'&&!registration.active) offline='Offline setup failed · Reopen online'
      })
    }
    watch()
    registration.onupdatefound=watch
    await sw.ready
    offline='Ready offline'
    if(dialog==='settings') options(true)
    updateReady()
  } catch {offline='Reopen online to enable offline play'}
}
theme()
landing()
warning(store.warning)
setupOffline()
