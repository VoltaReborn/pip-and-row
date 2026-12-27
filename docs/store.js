import {createGame,play,validateGame} from './engine.js'

export const levels = ['Easy','Medium','Hard','Expert']
export const key = 'pip-and-row:table:v1'
export const modes = ['Solo','Pass & play']
export const defaults = {
  theme:'dark', felt:0, motion:true, sound:true, haptics:false, explain:false, speed:1, palette:[0,1,2,3]
}
export const blank = () => ({
  version:1, options:{...defaults,palette:defaults.palette.slice()}, active:null, history:[],
  stats:{games:0,local:0,solo:0,wins:0,lines:0,draws:0,levels:levels.map(()=>[0,0])}
})
export function start(players,goal,seed,starter=Math.floor(Math.random()*players.length)) {
  return {players,goal,seed,starter,log:[]}
}
// Rebuild from a reproducible deal and the exact legal actions. No opponent
// decision is rerolled after reload, even for the stochastic difficulties.
export function restore(a) {
  if (!a || !Number.isInteger(a.seed) || a.seed<0 || a.seed>4294967295 ||
      !Array.isArray(a.log) || a.log.length>750) throw Error('Invalid record')
  let state = createGame(a)
  if(state.players[0].level || state.players.some(p=>p.name.length>16) ||
     !(state.players.slice(1).every(p=>p.level===null) ||
       state.players.slice(1).every(p=>p.level && p.level===state.players[1].level))) throw Error('Invalid seats')
  for(const entry of a.log) {
    if(entry.seat!==state.turn||typeof entry.why!=='string'||entry.why.length>500) throw Error('Invalid entry')
    state=play(state,entry.move)
  }
  if(!validateGame(state)) throw Error('Invalid table')
  return state
}
export function undo(a) {
  const log = a.log.slice()
  while(log.length && log.at(-1).seat !== 0) log.pop()
  if (!log.length) return null
  log.pop()
  return {...a,log}
}
export function finish(data,game) {
  const {stats,history}=data, {players,winner,lines,goal,ply}=game
  const level=players[1].level
  const teams=new Set(players.map(p=>p.team)).size
  const local=!level
  const result=winner===-1?'Draw':local?(teams===players.length?players[winner].name:'Team '+(winner+1))+' won':winner===0?'Win':'Loss'
  history.unshift({date:Date.now(),level,players:players.length,goal,result,
    score:Array.from({length:teams},(_,i)=>lines.filter(l=>l.team===i).length).join(' – '),ply})
  history.splice(100)
  stats.games++
  stats.lines+=lines.length
  if(winner===-1) stats.draws++
  if(local) stats.local++
  else {
    stats.solo++
    const counts=stats.levels[levels.indexOf(level)]
    counts[0]++
    if(winner===0) {stats.wins++; counts[1]++}
  }
  data.active=null
}
function valid(data) {
  const {version,options:o,stats:s,history:h,active:a}=data
  const count=n=>Number.isSafeInteger(n)&&n>=0
  return version===1 && ['dark','light'].includes(o.theme) && count(o.felt) && o.felt<6 &&
    [o.sound,o.motion,o.haptics,o.explain].every(v=>typeof v==='boolean') &&
    [0,1,2].includes(o.speed) && Array.isArray(o.palette) && o.palette.length===4 &&
    new Set(o.palette).size===4 && o.palette.every(v=>count(v)&&v<8) &&
    [s.games,s.solo,s.wins,s.local,s.lines,s.draws].every(count) &&
    Array.isArray(s.levels)&&s.levels.length===4&&s.levels.every(row=>Array.isArray(row)&&row.length===2&&row.every(count)) &&
    Array.isArray(h)&&h.length<=100&&h.every(g=>count(g.date)&&g.date<8e15&&
        [null,...levels].includes(g.level)&&count(g.players)&&count(g.goal)&&count(g.ply)&&
        typeof g.result==='string'&&typeof g.score==='string') &&
    (a===null || restore(a).winner===null)
}
// Keep one previous revision. Only our namespaced keys belong to this app.
export function openTable(storage) {
  let revision, saved, warning='', readable=true
  try {
    revision=storage.getItem(key)
    if(revision===null) saved=blank()
    else {
      for(const raw of [revision,storage.getItem(key+':backup')]) {
        try {
          const parsed=JSON.parse(raw)
          if(valid(parsed)) { saved=parsed; break }
        } catch { /* try the last known working revision */ }
      }
      if(!saved) { readable=false; warning='Save unreadable. Your original is safe. New play is temporary.' }
      else if(revision!==JSON.stringify(saved)) warning='Recovered your last readable save.'
    }
  } catch { readable=false; warning='Storage unavailable. This session won’t be saved.' }
  let backup=saved ? JSON.stringify(saved) : null
  return {
    data:saved||blank(), warning,
    write(next) {
      if(!readable) return 'temporary'
      try {
        if(storage.getItem(key)!==revision) return 'changed'
        const raw=JSON.stringify(next)
        if(backup) storage.setItem(key+':backup',backup)
        storage.setItem(key,raw)
        revision=backup=raw
        return 'saved'
      } catch { return 'temporary' }
    }
  }
}
