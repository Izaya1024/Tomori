const fs = require('node:fs')
const path = require('node:path')
const prefs = require('../shared/preferences')

function storage(dir) {
  fs.mkdirSync(dir, { recursive: true })
  const file = (key) => path.join(dir, key + '.json')
  function read(key, fallback, validate = (data) => data) {
    for (const suffix of ['', '.bak']) {
      try {
        return validate(JSON.parse(fs.readFileSync(file(key) + suffix, 'utf8')))
      } catch (error) {
        if (error.code !== 'ENOENT') console.warn('No se pudo cargar ' + key, error.message)
      }
    }
    return fallback
  }
  function write(key, data) {
    const dest = file(key)
    fs.writeFileSync(dest + '.tmp', JSON.stringify(data))
    if (key === 'preferencias' && fs.existsSync(dest)) {
      try {
        prefs.validate(JSON.parse(fs.readFileSync(dest, 'utf8')))
        fs.copyFileSync(dest, dest + '.bak')
      } catch {
        /* Conservar el último respaldo válido. */
      }
    }
    fs.renameSync(dest + '.tmp', dest)
  }
  const settings = () => read('preferencias', prefs.defaults, prefs.validate)
  const session = () =>
    read('sesion', null, (data) => {
      if (Array.isArray(data?.items)) {
        if (!data.items.length) return null
        for (const item of data.items) {
          if (!item.dir || !Array.isArray(item.books) || !Array.isArray(item.skip)) return null
          prefs.validate(item.preferences)
        }
        return data
      }
      if (!data?.dir || !Array.isArray(data.books) || !Array.isArray(data.skip)) return null
      prefs.validate(data.preferences)
      return data
    })
  return {
    read,
    write,
    settings,
    session,
    discard: () => fs.rmSync(file('sesion'), { force: true }),
  }
}

function restore(saved, series, dir) {
  const byNumber = new Map(series.chapters.map((c) => [c.n, c]))
  const files = new Set(series.chapters.flatMap((c) => c.pages))
  const relocate = (file) => {
    const relative = path.relative(saved.dir, file)
    return relative.startsWith('..') || path.isAbsolute(relative) ? file : path.join(dir, relative)
  }
  const missing = []
  const books = saved.books.map((book) => {
    const chapters = book.chapters
      .map((n) => {
        if (!byNumber.has(n)) missing.push('Capítulo ' + n)
        return byNumber.get(n)
      })
      .filter(Boolean)
    let cover = book.cover && relocate(book.cover)
    if (cover && !fs.existsSync(cover)) {
      missing.push(path.basename(cover))
      cover = null
    }
    const decisions = Object.fromEntries(
      Object.entries(book.decisions || {})
        .map(([f, v]) => [relocate(f), v])
        .filter(([f]) => files.has(f)),
    )
    return { ...book, chapters, decisions, cover }
  })
  const skip = saved.skip.map(relocate).filter((f) => files.has(f))
  const reviews = saved.reviews
    ?.map((group) => ({
      ...group,
      items: group.items
        .map((item) => ({ ...item, file: relocate(item.file) }))
        .filter((item) => files.has(item.file)),
    }))
    .filter((group) => group.items.length)
  const pending = (saved.pending || []).map(relocate)
  return { ...saved, dir, books, skip, pending, missing, reviews }
}
module.exports = { storage, restore }
