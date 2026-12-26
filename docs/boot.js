setTimeout(()=>{
  const p=document.getElementById('load')
  if(p) {
    p.textContent='The game couldn’t load. Check your connection and try again.'
    const b=document.createElement('button')
    b.className='primary'
    b.textContent='Try again'
    b.onclick=()=>location.reload()
    p.after(b)
  }
},8000)
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault()
  window.installPrompt=event
})
