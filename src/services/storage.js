const I18n = require('../shared/i18n')
const fs = require('node:fs')
const path = require('node:path')
const prefs = require('../shared/preferences')

const { keys, mapPaths, validate, atomic, recover } = require('./profile')

function storage(dir, { base, readOnly = false } = {}) {
  if (!readOnly) {
    fs.mkdirSync(dir, { recursive: true })
    recover(dir)
  }
  const file = (key) => path.join(dir, key + '.json')
  const memory = new Map()
  const issues = new Set()
  function read(key, fallback, normalize = (data) => data) {
    if (memory.has(key)) return memory.get(key) === null ? fallback : normalize(memory.get(key))
    for (const suffix of ['', '.bak']) {
      try {
        const data = mapPaths(JSON.parse(fs.readFileSync(file(key) + suffix, 'utf8')), base, false)
        return normalize(validate(key, data))
      } catch (error) {
        if (error.code !== 'ENOENT') {
          console.warn(I18n.text('No se pudo cargar ') + key, error.message)
          issues.add(key)
        }
      }
    }
    return fallback
  }
  function preserve(key) {
    const target = file(key)
    if (issues.has(key) && fs.existsSync(target)) {
      fs.copyFileSync(target, target + '.recuperar-' + Date.now(), fs.constants.COPYFILE_EXCL)
      issues.delete(key)
    }
  }
  function write(key, data) {
    validate(key, data)
    if (readOnly) {
      memory.set(key, data)
      return
    }
    const target = file(key)
    preserve(key)
    if (key === 'preferencias' && fs.existsSync(target)) {
      const old = fs.readFileSync(target, 'utf8')
      try {
        prefs.validate(JSON.parse(old))
        atomic(target + '.bak', old)
      } catch (error) {
        if (error.code) throw error
      }
    }
    atomic(target, JSON.stringify(mapPaths(data, base, true)))
  }
  function snapshot() {
    const data = {}
    for (const key of keys) {
      const value = read(key, null)
      if (issues.has(key) && !readOnly) preserve(key)
      if (value !== null) data[key] = value
      else if (issues.has(key))
        throw Error(
          I18n.text('Revisa el archivo dañado ') + key + I18n.text('.json antes de continuar.'),
        )
    }
    return data
  }
  function discard() {
    if (readOnly) {
      memory.set('sesion', null)
      return
    }
    preserve('sesion')
    fs.rmSync(file('sesion'), { force: true })
  }
  return {
    dir,
    base,
    readOnly,
    read,
    write,
    snapshot,
    issues,
    discard,
    settings: () => read('preferencias', prefs.defaults, prefs.validate),
    session: () => read('sesion', null),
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
        if (!byNumber.has(n)) missing.push(I18n.text('Capítulo ') + n)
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
