import fs from 'node:fs'
import {createHash} from 'node:crypto'
const {version}=JSON.parse(fs.readFileSync('package.json','utf8'))
const files='index.html app.js board.js menus.js engine.js ai.js store.js feedback.js art.js boot.js style.css felt.svg manifest.webmanifest icon-180.png icon-192.png icon-512.png fraunces.woff2 dm-sans.woff2 fraunces-OFL.txt dm-sans-OFL.txt'.split(' ')
const dir=process.argv[2]||'docs'
const hash=data=>createHash('sha256').update(data).digest('hex')
const manifest={}
for (const file of files) {
  const path=dir+'/'+file
  if(!fs.lstatSync(path).isFile()) throw Error(path)
  manifest[file]=hash(fs.readFileSync(path))
}
if(!fs.readFileSync(dir+'/app.js','utf8').includes("const version='"+version+"'")) throw Error('Version mismatch')
const release=version+'-'+hash(JSON.stringify(manifest)).slice(0,16)
const worker=fs.readFileSync('tools/worker.template','utf8')
fs.writeFileSync(dir+'/sw.js',"const release='"+release+"'\nconst files="+JSON.stringify(manifest,null,2)+"\n"+worker)
console.log(release)
