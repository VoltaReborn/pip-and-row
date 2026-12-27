import {levels} from './store.js'
import {icon,chip,glyph,hero,colors,colorNames,felts} from './art.js'
export const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
export const btn=(action,txt,cls='',attrs='')=>`<button class="${cls}" data-act="${action}" ${attrs}>${txt}</button>`
export const tool=(action,name,label,attrs='')=>btn(action,icon(name),'tool',`title="${label}" aria-label="${label}" ${attrs}`)
export const title='Sequence'
export const trim=`<div class="trim" aria-hidden="true">${['S','H','D','C'].map(s=>glyph(s)).join('')}</div>`
export function home(data) {
  const {options:o,active}=data
  const resume=active ? `${active.players[1].level||'Pass & play'} · ${active.players.length} players · Turn ${active.log.filter(e=>e.move.type!=='exchange').length+1}`:''
  return `<div class="home">
    <div class="top">${tool('sound',o.sound?'sound':'mute',o.sound?'Mute sounds':'Enable sounds')}${tool('settings','gear','Settings')}</div>
    <div class="landing">
      <section class="brand">${hero()}<h1>${title}</h1>
      <div class="sub"><i></i> Five in a row <i></i></div></section>
      <section class="choices">
      ${active?btn('resume',icon('cards')+'<span>Resume game<small>'+resume+'</small></span>'+icon('right'),'primary big')+
        btn('new',icon('plus')+'New game','secondary big'):
        btn('solo',icon('bot')+'Single player'+icon('right'),'primary big')+
        btn('local',icon('people')+'Pass & play'+icon('right'),'secondary big')}
      <div class="links">${btn('how',icon('book')+'How to play')}${btn('stats',icon('stats')+'Statistics')}</div>
      ${trim}
      </section>
    </div></div>`
}
export const row=(action,ico,label)=>btn(action,icon(ico)+label+icon('right'),'row')
function segments(label,property,items,current,labels=items) {
  return `<div class="field"><h3>${label}</h3><div class="segments" role="group" aria-label="${label}">${items.map((n,i)=>btn(property+'-'+n,labels[i],'',`aria-pressed="${n===current}"`)).join('')}</div></div>`
}
export function setup(config,o) {
  const {solo,n,sides,level,goal,names}=config
  const groups=n===4?[4,2]:[2,3]
  const people=Array.from({length:n},(_,i)=>{
    const t=i%sides
    return `<label class="seat">${chip(t,o.palette)}
      <span>${sides===n?'Seat '+(i+1):'Team '+(t+1)}</span>
      ${solo?`<b>${i===0?'You':'Bot '+i}</b>`:`<input aria-label="Player ${i+1} name" data-seat="${i}" maxlength="12" autocomplete="off" placeholder="Player ${i+1}" value="${esc(names[i]||'')}">`}
      </label>`
  }).join('')
  return `${solo?segments('Difficulty','level',levels,level):''}
  ${segments('Players'+(solo?' including you':''),'seats',[2,3,4,6],n)}
  ${n===4||n===6?segments('Play style','sides',groups,sides,n===4?['Individual','2 teams of 2']:['2 teams of 3','3 teams of 2']):''}
  ${segments('Lines to win','goal',[1,2,3],goal)}
  ${sides>2?`<p class="hint">${sides===4?'Four sides often draw. Try teams for a more decisive game.':'With three sides, one line gives the best chance of avoiding a draw.'}</p>`:''}
  <h3>Turn order</h3><div class="seats">${people}</div>
  <p class="hint">A random player starts. Rematches rotate the starting player. ${solo?'Undo is available until the game ends.':'Pass the device between turns. Names are optional.'}</p>`
}
export function settings(o,offline,version) {
  const toggle=(prop,label,desc='')=>btn('toggle-'+prop,`<span>${label}${desc?'<small>'+desc+'</small>':''}</span><i></i>`,'toggle',`role="switch" aria-checked="${o[prop]}"`)
  return `${segments('Theme','theme',['dark','light'],o.theme,['Dark','Light'])}
  <h3>Table felt</h3><div class="felts" role="group" aria-label="Table felt">
   ${felts.map(([name,c,d,,l,m],i)=>btn('felt-'+i,(o.felt===i?icon('check'):'')+name,'felt',`aria-pressed="${o.felt===i}" style="--from:${o.theme==='dark'?c:l};--to:${o.theme==='dark'?d:m}"`)).join('')}
  </div>
  ${segments('AI turn speed','speed',[0,1,2],o.speed,['Relaxed','Normal','Fast'])}
  ${toggle('explain','Explain AI moves','See the thinking behind the last move.')}
  ${toggle('motion','Animations')}${toggle('sound','Sound effects')}
  ${toggle('haptics','Haptic feedback',navigator.vibrate?'Uses device vibration.':'Unavailable in this browser.')}
  <h3>Chip colors</h3><p class="hint">Choosing a color in use swaps the two colors.</p>
  ${o.palette.map((index,i)=>`<div class="swatches">${chip(i,o.palette)}<span>${i+1}</span>
    ${colors.map((c,j)=>btn('color-'+i+'-'+j,index===j?icon('check'):'','sample',`style="--color:${c}" aria-label="Side ${i+1}, ${colorNames[j]}" aria-pressed="${index===j}"`)).join('')}</div>`).join('')}
  ${row('install','download','Install game')}
  <p class="hint">${title} v${version} · ${offline}<br>Games and settings stay in this browser or installed app.</p>
  ${btn('update','Check for updates','secondary wide')}`
}
export function statistics({stats:s,history:h}){
  const rate=(w,n)=>n?Math.round(100*w/n)+'%':'—'
  return `<div class="totals"><div>${s.games}<small>Games</small></div><div>${s.wins}<small>Solo wins</small></div><div>${rate(s.wins,s.solo)}<small>Solo rate</small></div></div>
  <p class="hint">${s.local} local · ${s.solo} solo · ${s.draws} draws · ${s.lines} total lines</p>
  <h3>Solo by difficulty</h3>
  ${levels.map((level,i)=>{
    const [n,w]=s.levels[i]
    return `<div class="record"><b>${level}</b><span>${w} / ${n} won</span><b>${rate(w,n)}</b></div>`
  }).join('')}
  <h3>Recent games</h3>
  ${h.map(g=>`<div class="record"><span><b>${esc(g.result)}</b><small>${new Date(g.date).toLocaleDateString()} · ${g.ply} turns</small></span><span>${g.level||'Local'} · ${g.players}P<small>${g.goal} to win</small></span><b>${esc(g.score)}</b></div>`).join('')||'<p>Finish your first game to see it here.</p>'}
  <p class="hint">Lifetime totals and the last 100 finished games on this device. Draws count as games played. Tutorial rounds and abandoned games don’t count.</p>`
}
export const rules=`
  <h3>Make a line</h3>
  <p>Connect five of your chips horizontally, vertically or diagonally. The four gold stars belong to everyone. A star and four chips count as five.</p>
  <h3>Play a card</h3>
  <p>Choose a card, then tap either matching open space to place your chip. Tap the same card again to cancel. You draw a replacement automatically while cards remain.</p>
  <h3>Use your Jacks</h3>
  <p><b>Two eyes · J♣︎ J♦︎</b><br>Pick any empty space, then tap Place to confirm.</p>
  <p><b>One eye · J♠︎ J♥︎</b><br>Remove one opposing chip. You can’t remove a teammate’s chip or one in a completed line.</p>
  <h3>Exchange a dead card</h3>
  <p>If both copies on the board are occupied, select that card and tap Exchange. Do this once before your move while the draw pile lasts. Jacks can’t be exchanged.</p>
  <h3>Scoring and teams</h3>
  <p>Lines are marked in gold and protected. Two lines on the same side can share at most one space. A single move can finish multiple lines. Teammates alternate with opponents and share chips and lines.</p>
  <h3>End of play</h3>
  <p>First to the chosen number of lines wins. A random player starts each new game. On a rematch or restart, the player after the previous starter goes first. Two full decks are dealt without jokers. Finish your hand when the pile runs out. Pass only when no move or exchange is possible. If everyone passes in a row without trading or all cards run out, it’s a draw.</p>
  <h3>At the table</h3>
  <p>A mint AI badge marks the bot’s last placement or removal until another space is played. Tap the move beside the zoom controls to zoom in on it. The NEW tab marks your latest draw.</p>
  <p>Pinch or use + and − to zoom. Drag to pan and tap the percentage to reset. With no card selected, tap a chip to see what’s underneath.</p>
  <p>With a keyboard, select a card with 1–7 and use the arrow keys and Enter on the board. Escape cancels a selection.</p>`
