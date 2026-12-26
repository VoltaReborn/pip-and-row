import {readdirSync,readFileSync,lstatSync,mkdirSync,copyFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const folder=process.argv[2]||'docs'
const pkg=JSON.parse(readFileSync('package.json'))
const sw=readFileSync(folder+'/sw.js','utf8')
const files=JSON.parse(sw.match(/const files=(\{[^}]+\})/)[1])
const expected='ai.js app.js art.js board.js boot.js dm-sans-OFL.txt dm-sans.woff2 engine.js feedback.js felt.svg fraunces-OFL.txt fraunces.woff2 icon-180.png icon-192.png icon-512.png index.html manifest.webmanifest menus.js store.js style.css sw.js'.split(' ').sort()
assert.ok(sw.startsWith("const release='"+pkg.version+"-"))
assert.deepEqual([...Object.keys(files),'sw.js'].sort(),expected)
assert.deepEqual(readdirSync(folder).sort(),expected)
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
for(const name of expected){
 const path=folder+'/'+name
 assert.ok(lstatSync(path).isFile())
 const bytes=readFileSync(path)
 if(name!=='sw.js') assert.equal(digest(bytes),files[name],name)
 if(process.env.LIVE){
    const response=await fetch(new URL(name,process.env.LIVE))
    assert.ok(response.ok,name)
    assert.equal(digest(new Uint8Array(await response.arrayBuffer())),digest(bytes),name)
 }
}
console.log('Verified',expected.length,'files',pkg.version,process.env.LIVE||folder)
