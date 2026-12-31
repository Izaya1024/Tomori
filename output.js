const path = require('node:path')
const fs = require('node:fs')

function uniqueDirectory(root, name) {
  for (let n = 1; ; n++) {
    const target = path.join(root,n===1 ? name : name+' ('+n+')')
    try {
      fs.mkdirSync(target)
      return target
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
  }
}

function canReplace(target, books) {
  if (!fs.existsSync(target) || !fs.lstatSync(target).isDirectory()) return false
  const base = fs.realpathSync(target)
  return books.every(book => [...book.chapters.flatMap(c => c.pages),book.cover].filter(Boolean).every(file => {
    const relative = path.relative(base,fs.realpathSync(file))
    return relative.startsWith('..'+path.sep) || path.isAbsolute(relative)
  }))
}

function publish(staging, target, format) {
  const moved = []
  let backup
  try {
    for (const name of fs.readdirSync(staging)) {
      const source = path.join(staging,name)
      let dest = path.join(target,name)
      if (fs.existsSync(dest)) {
        const archive = name.endsWith('.'+format) && fs.lstatSync(source).isFile() && fs.lstatSync(dest).isFile()
        if (archive) {
          backup ??= uniqueDirectory(target,'Respaldo')
          fs.renameSync(dest,path.join(backup,name))
        } else {
          let n = 2
          while (fs.existsSync(dest)) dest = path.join(target,name+' ('+(n++)+')')
        }
      }
      fs.renameSync(source,dest)
      moved.push({source,dest})
    }
    fs.rmdirSync(staging)
    return target
  } catch (error) {
    for (const {source,dest} of moved.reverse()) fs.renameSync(dest,source)
    if (backup) {
      for (const name of fs.readdirSync(backup)) fs.renameSync(path.join(backup,name),path.join(target,name))
      fs.rmdirSync(backup)
    }
    throw error
  }
}
module.exports = { uniqueDirectory, canReplace, publish }
