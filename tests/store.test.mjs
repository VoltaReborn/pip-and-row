import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openTable,blank,restore,start,finish,key,undo} from '../docs/store.js'
import {chooseMove} from '../docs/ai.js'
import {play} from '../docs/engine.js'

function storage(){
  const map=new Map()
  return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
}
function deal(n=2){
  return start(Array.from({length:n},(_,i)=>({name:'Seat '+i,team:i%2,level:i?'Hard':null})),2,294,0)
}
function run(a,s){
  const {move,explanation}=chooseMove(s,'Expert')
  a.log.push({seat:s.turn,move,why:explanation})
  return play(s,move)
}
test('new deals sample every seat independently of the shuffle',t=>{
  const random=t.mock.method(Math,'random',()=>0)
  for(const n of [2,3,4,6]){
    const {players}=deal(n)
    for(let i=0;i<n;i++){
      random.mock.mockImplementation(()=> (i+.5)/n)
      const a=start(players,2,294)
      assert.equal(a.starter,i)
      assert.equal(restore(a).turn,i)
      assert.deepEqual(restore(a).hands,restore(deal(n)).hands)
    }
  }
})
test('older games open at seat zero and invalid openers are rejected',()=>{
  const a=deal()
  delete a.starter
  assert.equal(restore(a).turn,0)
  for(const starter of [-1,2,0.5,null,'1']) assert.throws(()=>restore({...a,starter}))
})
test('undo keeps opening bots and a reload restores their exact moves',()=>{
  const a={...deal(6),starter:3}
  let s=restore(a)
  for(let i=3;i<6;i++){assert.equal(s.turn,i);s=run(a,s)}
  assert.equal(undo(a),null)
  const before=s
  s=run(a,s)
  s=run(a,s)
  assert.deepEqual(restore(JSON.parse(JSON.stringify(a))),s)
  assert.deepEqual(restore(undo(a)),before)
})
test('replay after every action and persist one complete result',()=>{
  const memory=storage()
  let table=openTable(memory)
  let state=restore(table.data.active=deal())
  while(state.winner===null){
    state=run(table.data.active,state)
    assert.deepEqual(restore(table.data.active),state)
    if(state.winner!==null) finish(table.data,state)
    assert.equal(table.write(table.data),'saved')
    table=openTable(memory)
  }
  const {active,history,stats}=table.data
  assert.equal(active,null)
  assert.equal(history.length,1)
  assert.equal(stats.games,1)
  assert.deepEqual(stats.levels[2],[1,Number(state.winner===0)])
})
test('undo rewinds a human decision and all intervening AI moves, including teammates',()=>{
  const a=deal(6)
  let s=restore(a)
  assert.equal(undo(a),null)
  s=run(a,s)
  assert.deepEqual(restore(undo(a)),restore(deal(6)))
  while(s.turn!==0) s=run(a,s)
  const before=s
  assert.equal(before.drawn[0],a.log[0].move.index)
  do {s=run(a,s)} while(s.turn!==0)
  const rewound=restore(undo(a))
  assert.equal(rewound.drawn[0],before.drawn[0])
  assert.deepEqual(rewound,before)
})
test('invalid records cannot overwrite a valid backup or another open table',()=>{
  const mem=storage(),first=openTable(mem),second=openTable(mem)
  first.data.active=deal()
  first.data.options.felt=3
  assert.equal(first.write(first.data),'saved')
  assert.equal(second.write(second.data),'changed')
  const s=restore(first.data.active)
  run(first.data.active,s)
  first.write(first.data)
  const damaged=structuredClone(first.data)
  damaged.active.log[0].seat=1
  mem.setItem(key,JSON.stringify(damaged))
  const recovered=openTable(mem)
  assert.match(recovered.warning,/Recovered/)
  assert.equal(recovered.data.active.log.length,0)
  assert.equal(recovered.data.options.felt,3)
  mem.setItem(key,JSON.stringify({version:2}))
  mem.setItem(key+':backup','bad')
  assert.equal(openTable(mem).write(blank()),'temporary')
  assert.equal(mem.getItem(key),'{"version":2}')
  assert.equal(openTable(undefined).write(blank()),'temporary')
})
test('lifetime statistics exceed history cap, with local play separate',()=>{
  const d=blank()
  for(let i=0;i<110;i++) finish(d,{players:[{level:null},{level:null}],winner:-1,lines:[],goal:1,ply:100})
  assert.equal(d.history.length,100)
  assert.equal(d.stats.local,110)
  assert.equal(d.stats.draws,110)
  assert.equal(d.stats.solo,0)
})
