const paths = {
  locate:'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M12 1v5m0 12v5M1 12h5m12 0h5M12 10v4m-2-2h4',
  gear:'M10 3 10.5 1.8h3L14 4l2 .8 2-1 2.3 2.3-1.1 2 1 2 2 .6v3l-2 .6-1 2 1.1 2-2.3 2.2-2-1-2 .8-.5 2h-3l-.6-2-2-.9-2 1-2.3-2.2 1-2-1-2-1.9-.5v-3L4 10l.9-2-1.2-2L6 3.8l2 1 2-.8z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  back:'M14 5 7 12l7 7', close:'M6 6l12 12M18 6 6 18', right:'M5 12h14m-6-6 6 6-6 6',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  stats:'M3 20h18M5 16v-5m7 5V4m7 12V8',
  tutorial:'M2 9l10-5 10 5-10 5z M6 11v6q6 4 12 0v-6m4-2v7',
  cards:'M10 4h10v15H10z M7 7 2 9l4 12 9-1 M15 9v5m-2.5-2.5h5',
  undo:'M3 10l6-6M3 10l6 6M3 10h11q7 0 7 8',
  plus:'M5 12h14M12 5v14', minus:'M5 12h14', fit:'M4 9V4h5M15 4h5v5m0 6v5h-5M9 20H4v-5',
  menu:'M3 6h18M3 12h18M3 18h18', info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.3',
  sound:'M4 9h4l5-5v16l-5-5H4zM17 8q4 4 0 8m3-11q6 7 0 14',
  mute:'M3 9h4l6-5v16l-6-5H3zM17 10l5 5m0-5-5 5', check:'M4 12l5 5L20 6',
  home:'M3 10l9-7 9 7v11h-6v-7H9v7H3z',
  restart:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  flag:'M5 22V4q4-3 8-1t7 0v10q-3 2-7 0t-8 1',
  trophy:'M6 3h12v5q0 7-6 8-6-1-6-8zM6 5H2q0 7 5 7m11-7h4q0 7-5 7M12 16v5m-5 0h10',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  swap:'M3 8h17l-4-4M21 16H4l4 4',
  bot:'M12 7V3m-2 0h4M6 7h12q3 0 3 3v7q0 3-3 3H6q-3 0-3-3v-7q0-3 3-3M8 12v2m8-2v2',
  people:'M9 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 20q0-5 7-5t7 5m0-16q6 4 0 8m2 3q4 1 4 5',
  layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5'
}
export const icon = name => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85"><path d="${paths[name]}"/></svg>`
export const suits = {
  H:'M50 94C40 80 3 58 3 31C3 5 34-4 50 21C66-4 97 5 97 31C97 58 60 80 50 94Z',
  S:'M50 2C35 21 4 38 4 58C4 80 30 89 46 70Q44 87 30 97H70Q56 87 54 70C70 89 96 80 96 58C96 38 65 21 50 2Z',
  D:'M50 0Q68 30 91 50Q68 70 50 100Q32 70 9 50Q32 30 50 0Z',
  C:'M41 43A22 22 0 1 1 59 43C98 18 114 81 76 81Q62 81 54 69Q55 87 70 97H30Q45 87 46 69Q38 81 24 81C-14 81 2 18 41 43Z',
  star:'M50 1 63 33 98 36 71 59 79 93 50 75 21 93 29 59 2 36 37 33Z'
}
export const colors = ['#1472c6','#d73339','#137954','#873dbc','#d77512','#d42482','#334260','#00959b']
export const colorNames = ['Blue','Red','Green','Purple','Amber','Rose','Slate','Teal']
// name, felt center, edge, board backing and light-theme tints
export const felts = [
  ['Evergreen','#156754','#032e27','#052f27','#e5f3de','#b4d3bc'],
  ['Atlantic','#1d5d88','#082543','#082c42','#e1eff7','#b3cfe3'],
  ['Merlot','#872f44','#370f1f','#441626','#ffece5','#eabcc0'],
  ['Plum','#684080','#261335','#321e40','#f4eafa','#d7c0e1'],
  ['Graphite','#445565','#101921','#192634','#f2f2ef','#c2cbd0'],
  ['Walnut','#815438','#341e13','#392519','#fcf5e4','#deceb2']
]
export const emblems = ['star','D','C','H']
export const glyph = (s, cls='suit') => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="${suits[s]}"/></svg>`
export const chip = (t,palette) => `<span aria-hidden="true" class="chip" style="--color:${colors[palette[t]]}">${glyph(emblems[t])}</span>`
export const red = card => 'HD'.includes(card.at(-1)) ? 'red' : ''
export const cardName = card => card==='*'?'Shared wild corner':
  (({K:'King',Q:'Queen',J:'Jack',A:'Ace'})[card[0]] || card.slice(0,-1))+' of '+({C:'clubs',S:'spades',H:'hearts',D:'diamonds'})[card.at(-1)]
export const notation = c => c.slice(0,-1)+({S:'♠︎',H:'♥︎',D:'♦︎',C:'♣︎'})[c.at(-1)]
const pip = (s,x,y,w,flip=false) => `<path fill="currentColor" d="${suits[s]}" transform="translate(${x} ${y}) rotate(${flip?180:0}) scale(${w/100}) translate(-50 -50)"/>`
const ink='#182638', gold='#edad39', crimson='#cc2939', paper='#fff9e8', blue='#20638b'

// Two mirrored busts on the court cards. Jacks wear a feathered cap.
function portrait(r,s) {
  const half = `<g stroke="${ink}" stroke-width="1.3" stroke-linejoin="round" fill="${gold}">
  <path fill="${blue}" d="M21 71V58L49 44 79 58V71"/>
  <path d="M22 60l18-13 32 24H58L33 54 22 66Z"/>
  <path fill="${crimson}" d="M37 52l7-5 31 24h-8z"/>
  <path d="M76 68 59 54l5-4 14 10M26 70l10-9 15 10"/>
  <path fill="${paper}" d="M41 30H63L59 41l3 5h-4q-1 10-13 7l-9-9Z"/>
  <path fill="${ink}" d="M35 31q-8 17 6 21l5-18zm17 7h6l-3 2z"/>
  <path d="M37 33q-6 15 7 25l5-3q-9-8-4-21zM40 35q-4 11 5 19M55 48h3"/>
  ${r==='K'?`<path fill="${ink}" d="M46 44q6 9 13 5 4 7-6 11l-8-7Z"/>`:''}
  ${r==='J'?`<path fill="${crimson}" d="M33 30C21 17 44 11 62 26l2 5z"/><path d="M39 24q-16-6-10-13 12 4 10 13Z"/>`:
    `<path d="M37 30 30 15l12 7 6-11 7 10 12-6-6 16Z"/>`}
  <path d="M34 27h29v6H34z"/>
  <path stroke="${crimson}" stroke-width="3" stroke-dasharray="3 2" d="M37 30h24"/>
  <path d="M71 52 68 24l4-8 4 8-3 28Z"/><path stroke-width="3" d="M66 49h12"/>
  </g>${pip(s,28,41,11)}`
  return `<rect x="21" y="10" width="58" height="120" fill="${paper}" stroke="${ink}" stroke-width="1.7"/>${half}<g transform="rotate(180 50 70)">${half}</g>`
}
function spots(rank,s) {
  if (rank==='A') return pip(s,50,70,54)
  if ('KQJ'.includes(rank)) return portrait(rank,s)
  const n=Number(rank), rows=n>=9?[28,56,84,112]:n>=6?[30,70,110]:[30,110]
  let out=rows.map(y=>n<4?pip(s,50,y,23,y>70):pip(s,32,y,20,y>70)+pip(s,68,y,20,y>70)).join('')
  if ([3,5,9].includes(n)) out+=pip(s,50,70,21)
  if ([7,8,10].includes(n)) out+=pip(s,50,n===10?42:50,19)
  if ([8,10].includes(n)) out+=pip(s,50,n===10?98:90,19,true)
  return out
}
export function face(c,hand=false) {
  const r=c.slice(0,-1),s=c.at(-1)
  if(hand) return `<svg viewBox="0 0 100 140" class="face ${red(c)}" aria-hidden="true">
    <text x="30" y="39" fill="currentColor" font-family="DM,sans-serif" font-size="42" font-weight="800" text-anchor="middle" letter-spacing="-2">${r}</text>
    ${pip(s,73,24,34)}<g transform="translate(13 39) scale(.74 .70)">${spots(r,s)}</g></svg>`
  const index=`<text x="10.8" y="20" fill="currentColor" font-family="Georgia,serif" font-size="21" font-weight="bold" text-anchor="middle" ${r==='10'?'textLength="18" lengthAdjust="spacingAndGlyphs"':''}>${r}</text>${pip(s,11,30,14)}`
  return `<svg viewBox="0 0 100 140" class="face ${red(c)}" aria-hidden="true">${index}${spots(r,s)}<g transform="rotate(180 50 70)">${index}</g></svg>`
}
export function hero() {
  const stack=(n,t)=>`<div class="stack s${t}">${Array.from({length:n},(_,i)=>`<div style="bottom:${i*9}%;transform:rotate(${i*17}deg)">${chip(t,[0,1])}</div>`).join('')}</div>`
  const rays=Array.from({length:43},(_,i)=>`<path d="M250 ${i%2?24:4}v${i%2?16:32}" opacity="${i%2?.5:.8}" transform="rotate(${i*5-105} 250 201)"/>`).join('')
  return `<div class="hero" aria-hidden="true"><svg viewBox="0 0 500 300" class="rays"><g stroke="currentColor" stroke-width="1.5">${rays}</g>${[[64,97],[440,134],[393,44],[122,52],[467,196],[34,158]].map(([x,y],i)=>`<path fill="currentColor" transform="translate(${x} ${y}) scale(${i%2?0.65:1})" d="M0-19Q2 0 13 0Q0 1 0 19Q-2 0-13 0Q0-1 0-19"/>`).join('')}</svg>
    ${['7H','AS','KD'].map((c,i)=>`<div style="--tilt:${(i-1)*24}deg" class="displayCard">${face(c)}</div>`).join('')}
    ${stack(4,0)}${stack(2,1)}<div class="loose">${chip(1,[0,1])}</div></div>`
}
