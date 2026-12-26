// Short filtered noise bursts and decaying resonances for paper and wood.
let context
export function unlock(options) {
  if(!options.sound || !window.AudioContext) return
  try {
    context??=new AudioContext()
    if(context.state==='suspended') context.resume().catch(()=>{})
  } catch { /* silent mode */ }
}
export function feedback(options,type) {
  if(options.haptics && navigator.vibrate) {
    try { navigator.vibrate(type==='win'?[18,60,32]:type==='card'?6:14) } catch {}
  }
  if(!options.sound || !context || context.state!=='running') return
  const c=context, at=c.currentTime
  function hit(start,frequency,duration,level) {
    const gain=c.createGain(),osc=c.createOscillator()
    osc.frequency.setValueAtTime(frequency,start)
    osc.frequency.exponentialRampToValueAtTime(frequency*0.7,start+duration)
    gain.gain.setValueAtTime(level,start)
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration)
    osc.connect(gain).connect(c.destination)
    osc.start(start)
    osc.stop(start+duration)
  }
  if(type==='card'||type==='remove') {
    const src=c.createBufferSource(),buf=c.createBuffer(1,c.sampleRate*.09,c.sampleRate)
    const v=buf.getChannelData(0)
    for(let i=0;i<v.length;i++) v[i]=(Math.random()-.5)*Math.sin(i/v.length*Math.PI)*.063
    src.buffer=buf
    const filter=c.createBiquadFilter()
    filter.type='bandpass'
    filter.frequency.value=type==='card'?2900:1200
    src.connect(filter).connect(c.destination)
    src.start()
  } else {
    for(let i=0;i<(type==='win'?5:1);i++) {
      hit(at+i*.085,320+i*32,.083,.125)
      hit(at+i*.085,1310+i*63,.044,.055)
      hit(at+i*.085+.019,725,.04,.041)
    }
  }
}
