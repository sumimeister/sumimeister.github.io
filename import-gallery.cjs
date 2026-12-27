const fs = require('node:fs')
const path = require('node:path')
const { createHash, randomUUID } = require('node:crypto')
const { execFileSync, spawnSync } = require('node:child_process')
const at = (...parts) => path.join(__dirname, ...parts)
const inbox = at('gallery-inbox')
const manifest = at('data', 'site.json')
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex')

function run() {
  fs.mkdirSync(inbox, { recursive: true })
  const site = JSON.parse(fs.readFileSync(manifest, 'utf8'))
  const known = new Map(site.gallery.map(name => [path.parse(name).name, at('static/gallery', name)]))
  const queue = new Map()
  const entries = fs.readdirSync(inbox, {withFileTypes:true})
    .filter(entry => entry.isFile() && !entry.name.startsWith('.'))
    .sort((a,b) => a.name.localeCompare(b.name,'en',{numeric:true}))
  for (const {name} of entries) {
    const ext = path.extname(name).toLowerCase()
    if (!['.jpg','.jpeg','.png','.gif'].includes(ext)) {
      console.warn('Unsupported format, skipped:', name)
      continue
    }
    const source = path.join(inbox, name)
    const hash = digest(source)
    const stem = hash.slice(0,16)
    if (known.has(stem)) {
      if (digest(known.get(stem)) !== hash) throw Error('Hash prefix conflict: '+name)
      console.log('Duplicate skipped:', name)
      continue
    }
    known.set(stem, source)
    queue.set(stem+ext, source)
  }
  if (!queue.size) return console.log('No new images. Inbox:', inbox)

  const pwsh = spawnSync('where.exe',['pwsh.exe']).status===0 ? 'pwsh.exe' : 'powershell.exe'
  const stage = fs.mkdtempSync(path.join(inbox,'.stage-'))
  const temp = manifest+'.'+randomUUID()+'.tmp'
  const created = []
  try {
    fs.mkdirSync(path.join(stage,'static/gallery'), {recursive:true})
    for (const [file,source] of queue) {
      fs.copyFileSync(source,path.join(stage,'static/gallery',file))
    }
    const shapes = JSON.parse(execFileSync(pwsh,['-NoProfile','-NonInteractive','-File',
      at('gallery-previews.ps1'),'-Root',stage],{encoding:'utf8'}).trim())
    for (const file of queue.keys()) {
      if (!shapes[file]) throw Error('Missing preview: '+file)
      for (const relative of ['static/gallery/'+file,'static/previews/'+path.parse(file).name+'.jpg']) {
        fs.copyFileSync(path.join(stage,relative),at(relative),fs.constants.COPYFILE_EXCL)
        created.push(at(relative))
      }
      site.gallery.push(file)
      site.previews[file]=shapes[file]
    }
    fs.writeFileSync(temp,JSON.stringify(site,null,2)+'\n',{flag:'wx'})
    fs.renameSync(temp,manifest)
  } catch (error) {
    for (const file of created) fs.unlinkSync(file)
    throw error
  } finally {
    fs.rmSync(temp,{force:true})
    if (path.dirname(stage)===inbox && path.basename(stage).startsWith('.stage-'))
      fs.rmSync(stage,{recursive:true,force:true})
  }
  console.log('Added %d images. Gallery total: %d. Source files kept.',queue.size,site.gallery.length)
}
run()
