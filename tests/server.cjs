const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const types={'.html':'text/html','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.js':'text/javascript','.woff2':'font/woff2','.css':'text/css','.png':'image/png','.txt':'text/plain'}
module.exports=async function host(dir){
  const state={dir}
  const server=http.createServer((req,res)=>{
    const m=/^\/pip-and-row\/([a-zA-Z0-9.\-]*)(?:\?.*)?$/.exec(req.url)
    const file=m&&(m[1]||'index.html')
    if(!file||!types[path.extname(file)]||!fs.existsSync(path.join(state.dir,file))){
      res.writeHead(404);res.end();return
    }
    res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store'})
    res.end(state.bad===file?'broken':fs.readFileSync(path.join(state.dir,file)))
  })
  await new Promise(r=>server.listen(0,'127.0.0.1',r))
  return Object.assign(state,{url:'http://127.0.0.1:'+server.address().port+'/pip-and-row/',close:()=>server.close()})
}
