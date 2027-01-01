const I18n = require('../shared/i18n')
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const prefs = require('../shared/preferences')
const keys = ['preferencias', 'sesion', 'ventana', 'rutas', 'credits-v1']
const paths = new Set(['directory', 'source', 'output', 'dir', 'file', 'cover', 'pending', 'skip'])

function mapPaths(value, base, encode, key = '') {
  if (!base) return value
  if (typeof value === 'string' && value && paths.has(key)) {
    if (!encode) return path.resolve(base, value)
    const relative = path.relative(base, value)
    return path.isAbsolute(relative) ? value : relative || '.'
  }
  if (Array.isArray(value)) return value.map((v) => mapPaths(v, base, encode, key))
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        key === 'decisions' ? mapPaths(k, base, encode, 'file') : k,
        mapPaths(v, base, encode, k),
      ]),
    )
  return value
}

function validate(key, data) {
  function check(ok) {
    if (!ok) throw Error(I18n.text('Datos no válidos en ') + key + '.json')
  }
  const object = (v) => v && typeof v === 'object' && !Array.isArray(v)
  const strings = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string')
  check(object(data))
  if (key === 'preferencias') prefs.validate(data)
  if (key === 'rutas') check(Object.values(data).every((v) => typeof v === 'string'))
  if (key === 'ventana') {
    for (const k of ['width', 'height', 'x', 'y'])
      if (k in data) check(Number.isSafeInteger(data[k]))
    for (const k of ['maximized', 'compact']) if (k in data) check(typeof data[k] === 'boolean')
  }
  if (key === 'credits-v1')
    check(
      Object.entries(data).every(([k, v]) => /^[a-f0-9]{64}$/.test(k) && typeof v === 'boolean'),
    )
  if (key === 'sesion') {
    const items = data.items ?? [data]
    check(Array.isArray(items) && items.length && typeof data.name === 'string')
    for (const item of items) {
      check(
        object(item) &&
          typeof item.dir === 'string' &&
          item.dir &&
          typeof item.name === 'string' &&
          Array.isArray(item.books) &&
          strings(item.skip),
      )
      prefs.validate(item.preferences)
      if (item.pending) check(strings(item.pending))
      for (const b of item.books) {
        check(
          object(b) &&
            typeof b.title === 'string' &&
            strings(b.chapters) &&
            (!b.cover || typeof b.cover === 'string'),
        )
        if (b.decisions) check(object(b.decisions))
      }
      if (item.reviews)
        check(
          Array.isArray(item.reviews) &&
            item.reviews.every(
              (g) => Array.isArray(g?.items) && g.items.every((i) => typeof i?.file === 'string'),
            ),
        )
    }
  }
  return data
}

function atomic(file, text) {
  const temp = file + '.' + randomUUID() + '.tmp'
  try {
    fs.writeFileSync(temp, text, { flag: 'wx', flush: true })
    fs.renameSync(temp, file)
  } finally {
    fs.rmSync(temp, { force: true })
  }
}
function probe(dir) {
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, '.prueba-' + randomUUID())
  fs.writeFileSync(file, '', { flag: 'wx' })
  fs.unlinkSync(file)
}

const managed = [...keys.map((k) => k + '.json'), 'preferencias.json.bak']
const journal = '.tomori-migracion.json'
function recover(dir) {
  const file = path.join(dir, journal)
  if (!fs.existsSync(file)) return
  const old = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (!managed.every((k) => old[k] === null || typeof old[k] === 'string'))
    throw Error(I18n.text('Migración incompleta. Revisa los respaldos de Tomori.'))
  for (const k of managed) {
    const target = path.join(dir, k)
    if (old[k] === null) fs.rmSync(target, { force: true })
    else atomic(target, old[k])
  }
  fs.unlinkSync(file)
}

function replace(dir, data, base) {
  probe(dir)
  recover(dir)
  const staged = {}
  for (const key of keys)
    if (Object.hasOwn(data, key)) {
      const text = JSON.stringify(mapPaths(data[key], base, true))
      validate(key, mapPaths(JSON.parse(text), base, false))
      staged[key + '.json'] = text
    }
  if (staged['preferencias.json']) staged['preferencias.json.bak'] = staged['preferencias.json']
  const before = Object.fromEntries(
    managed.map((name) => {
      const file = path.join(dir, name)
      return [name, fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null]
    }),
  )
  // Un diario completo permite repetir la recuperación si se interrumpe el reemplazo.
  const file = path.join(dir, journal)
  atomic(file, JSON.stringify(before))
  try {
    for (const name of managed) {
      const target = path.join(dir, name)
      if (staged[name] === undefined) fs.rmSync(target, { force: true })
      else atomic(target, staged[name])
    }
    fs.unlinkSync(file)
  } catch (error) {
    recover(dir)
    throw error
  }
}
module.exports = { keys, mapPaths, validate, atomic, probe, recover, replace }
