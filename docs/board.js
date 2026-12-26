import {BOARD,protectedCell} from './engine.js'
import {red,glyph,chip,cardName,colorNames} from './art.js'

export const coord=i=>'ABCDEFGHIJ'[i%10]+(Math.floor(i/10)+1)
// Keep the same reference for the on-board marker and the zoom shortcut.
export function markedMove(state) {
  const move=state.lastPlay
  return move && state.players[move.player].level ? move : state.last
}
function markAI(el) {
  el.querySelector('.ai-mark')?.remove()
  el.insertAdjacentHTML('beforeend','<span aria-hidden="true" class="ai-mark"><b>AI</b></span>')
}
export function drawBoard(root,state,palette,targets,highlight,animate) {
  const {board,lines}=state
  const last=markedMove(state)
  const bot=last?.type==='play' && state.players[last.player].level
  const marked=targets!==null
  root.classList.toggle('aim',marked&&targets.size>0)
  const matrix=root.querySelector('.matrix')
  if(!matrix.childElementCount) {
    matrix.innerHTML=BOARD.map((card,i)=>`<button type="button" tabindex="${i===0?0:-1}" data-cell="${i}" class="tile"><span class="print ${red(card)}">${card==='*'?glyph('star'):`<b>${card.slice(0,-1)}</b>${glyph(card.at(-1))}`}</span></button>`).join('')
  }
  BOARD.forEach((card,i)=>{
    const t=board[i],valid=targets?.has(i),locked=protectedCell(state,i), latest=last?.cell===i
    const el=matrix.children[i]
    const ai=bot && latest
    const aiLabel=ai ? 'last AI move, '+state.players[last.player].name+(last.kind==='remove'?' removed a chip':' placed a chip') : ''
    if(ai && !el.classList.contains('ai-spot')) markAI(el)
    if(!ai && el.classList.contains('ai-spot')) el.querySelector('.ai-mark')?.remove()
    el.className=['tile',card==='*'?'corner':'',valid?'eligible':'',locked?'locked':'',latest?'latest':'',ai?'ai-spot':'',ai&&t===null?'cleared':'',i===highlight?'target':''].join(' ')
    el.setAttribute('aria-label',[coord(i),cardName(card),t!==null?colorNames[palette[t]]+' chip':'',locked?'protected':'',valid?'play here':'',latest?aiLabel||'last move':''].filter(Boolean).join(', '))
    const id=t===null?'empty':t+':'+palette[t]
    if(el.dataset.piece!==id) {
      const old=el.querySelector('.chip')
      if(old && t===null && latest && animate) {
        old.classList.add('lift')
        setTimeout(()=>old.remove(),410)
      } else old?.remove()
      if(t!==null) {
        el.insertAdjacentHTML('beforeend',chip(t,palette))
        if(latest && animate) el.lastElementChild.classList.add('land')
      }
      el.dataset.piece=id
    }
  })
  const lineKey=JSON.stringify(lines)
  if(root.dataset.lines!==lineKey) {
    root.dataset.lines=lineKey
    root.querySelector('.threads').innerHTML=lines.map(({cells})=>{
      const a=cells[0],b=cells[4]
      return `<line x1="${a%10*10+5}" x2="${b%10*10+5}" y1="${Math.floor(a/10)*10+5}" y2="${Math.floor(b/10)*10+5}"/>`
    }).join('')
  }
}

// A tap must begin and end in the same cell. Once two pointers are down,
// neither finger can commit a move until the entire gesture has ended.
export function mountBoard(view,select) {
  const root=view.firstElementChild, fingers=new Map()
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
  let x=0,y=0,scale=1,origin,drag=false,cell=null
  function paint() {
    const max=view.clientWidth*(scale-1)/2
    x=clamp(x,-max,max)
    y=clamp(y,-max,max)
    root.style.transform=`translate3d(${x}px,${y}px,0) scale(${scale})`
    view.dataset.zoom=scale.toFixed(2)
    document.querySelector('[data-act="fit"]').textContent=Math.round(scale*100)+'%'
  }
  function zoom(next,cx=0,cy=0) {
    next=clamp(next,1,3)
    x=cx+(x-cx)*next/scale
    y=cy+(y-cy)*next/scale
    scale=next
    paint()
  }
  function point(e) {
    const r=view.getBoundingClientRect()
    return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2}
  }
  function center() {
    const [a,b]=[...fingers.values()]
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,d:1}
  }
  function rebase() {origin={...center(),ox:x,oy:y,scale}}
  function reveal(el) {
    if(scale===1) return
    const i=Number(el.dataset.cell)
    x=-(i%10-4.5)*view.clientWidth/10*scale
    y=-(Math.floor(i/10)-4.5)*view.clientHeight/10*scale
    paint()
  }
  view.onpointerdown=e=>{
    if(e.button!==0) return
    const el=e.target.closest('.tile')
    if(!fingers.size) {drag=false;cell=el}
    else drag=true
    fingers.set(e.pointerId,point(e))
    view.setPointerCapture(e.pointerId)
    rebase()
  }
  view.onpointermove=e=>{
    if(!fingers.has(e.pointerId)) return
    fingers.set(e.pointerId,point(e))
    const c=center()
    if(!drag && Math.hypot(c.x-origin.x,c.y-origin.y)>7) drag=true
    if(!drag) return
    scale=clamp(origin.scale*c.d/origin.d,1,3)
    x=c.x-(origin.x-origin.ox)*scale/origin.scale
    y=c.y-(origin.y-origin.oy)*scale/origin.scale
    paint()
  }
  view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>{
    if(!fingers.has(e.pointerId)) return
    const p=point(e)
    fingers.delete(e.pointerId)
    if(fingers.size) {drag=true; rebase(); return}
    if(!drag && cell && e.type==='pointerup' && Math.hypot(p.x-origin.x,p.y-origin.y)<8 &&
       document.elementFromPoint(e.clientX,e.clientY)?.closest('.tile')===cell) {
      select(Number(cell.dataset.cell))
    }
  }
  view.onclick=e=>{
    const el=e.target.closest('.tile')
    if(el && !e.detail) select(Number(el.dataset.cell))
  }
  view.onwheel=e=>{
    if(e.ctrlKey) return
    e.preventDefault()
    const p=point(e)
    zoom(scale*Math.exp(-e.deltaY*.002),p.x,p.y)
  }
  view.onkeydown=e=>{
    const el=e.target.closest('.tile')
    if(!el) return
    const i=+el.dataset.cell
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-10,ArrowDown:10,Home:-i,End:99-i}[e.key]
    if(delta===undefined) return
    e.preventDefault()
    const target=root.querySelector('[data-cell="'+clamp(i+delta,0,99)+'"]')
    el.tabIndex=-1
    target.tabIndex=0
    reveal(target)
    target.focus({preventScroll:true})
  }
  const observer=new ResizeObserver(paint)
  observer.observe(view)
  function locate(i) {
    const el=root.querySelector('[data-cell="'+i+'"]')
    zoom(1.75)
    reveal(el)
    if(el.classList.contains('ai-spot')) markAI(el)
  }
  return {step:d=>zoom(d?scale+.5*d:1),locate,destroy:()=>observer.disconnect()}
}
