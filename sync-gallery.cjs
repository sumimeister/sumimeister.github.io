const fs = require('node:fs')
const path = require('node:path')
const manifest = path.join(__dirname, 'data/site.json')
const site = JSON.parse(fs.readFileSync(manifest, 'utf8'))
const files = fs.readdirSync(path.join(__dirname, 'static/gallery'), {withFileTypes:true})
  .filter(entry => entry.isFile() && !entry.name.startsWith('.') && /\.(jpe?g|png|webp|gif|avif)$/i.test(entry.name))
  .map(entry => entry.name)
  .sort((a,b) => a.localeCompare(b,'en',{numeric:true}))

const originals = path.join(__dirname,'static/gallery')
const thumbs = path.join(__dirname,'static/previews')
const renamed = new Map()
const {createHash} = require('node:crypto')
const used = new Set()
for (const name of files) {
  const stem = createHash('sha256').update(fs.readFileSync(path.join(originals,name))).digest('hex').slice(0,16)
  const target = stem + path.extname(name).toLowerCase()
  if (used.has(stem)) throw Error('Duplicate image or hash prefix: '+name+' ('+stem+')')
  used.add(stem)
  if (target===name) continue
  if (fs.existsSync(path.join(originals,target)) || fs.existsSync(path.join(thumbs,stem+'.jpg')))
    throw Error('Target already exists: '+target)
  renamed.set(name,target)
}
const resolveName = name=>renamed.get(name) || name
site.gallery=site.gallery.map(resolveName)
site.previews=Object.fromEntries(Object.entries(site.previews || {}).map(([name,value])=>[resolveName(name),value]))
const pending = new Set(files.map(resolveName))
for (const file of ['2ee0d49266c49e33.jpg','d507bd4c3ef5e8a8.jpg']) {
  if (!pending.has(file)) throw Error('Missing shared website image: '+file)
}
for(const [name,target] of renamed){
  fs.renameSync(path.join(originals,name),path.join(originals,target))
  const old = path.join(thumbs,name+'.jpg')
  if(fs.existsSync(old))fs.renameSync(old,path.join(thumbs,path.parse(target).name+'.jpg'))
}
const retained = site.gallery.filter(name => pending.delete(name))
const removed = site.gallery.length - retained.length
for (const name of pending) retained.push(name)
const hasPwsh = process.platform === 'win32' &&
  require('node:child_process').spawnSync('where.exe',['pwsh.exe']).status===0
const previews = hasPwsh
  ? JSON.parse(require('node:child_process').execFileSync('pwsh.exe',
    ['-NoProfile','-NonInteractive','-File',path.join(__dirname,'gallery-previews.ps1')], {encoding:'utf8'}).trim())
  : site.previews || {}
const next = Object.fromEntries(retained.filter(name=>previews[name]).map(name=>[name,previews[name]]))
if (renamed.size || removed || pending.size || JSON.stringify(site.previews)!==JSON.stringify(next)) {
  site.previews = next
  site.gallery = retained
  fs.writeFileSync(manifest, JSON.stringify(site,null,2)+'\n')
}
console.log('Gallery: %d added, %d removed, %d total', pending.size, removed, retained.length)
