const I18n = require('../shared/i18n')
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { crc32 } = require('node:zlib')
const { pipeline } = require('node:stream/promises')
const { ZipFile } = require('yazl')
const { openPromise } = require('yauzl')
const { keys, validate, mapPaths } = require('./profile')

const limit = 64 * 1024 * 1024
async function loadBackup(file, home) {
  const zip = await openPromise(file, { lazyEntries: true, autoClose: false })
  const entries = new Map()
  let remaining = limit
  try {
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName
      if (
        entries.has(name) ||
        !['manifiesto', ...keys].some((k) => name === k + '.json') ||
        entry.uncompressedSize > remaining
      )
        throw Error(I18n.text('Contenido inesperado en el respaldo.'))
      const chunks = []
      const stream = await zip.openReadStreamPromise(entry)
      for await (const chunk of stream) {
        remaining -= chunk.length
        if (remaining < 0) throw Error(I18n.text('Respaldo demasiado grande.'))
        chunks.push(chunk)
      }
      const bytes = Buffer.concat(chunks)
      if (crc32(bytes) !== entry.crc32) throw Error(I18n.text('Respaldo dañado.'))
      entries.set(name, JSON.parse(bytes.toString('utf8')))
    }
  } finally {
    zip.close()
  }
  const meta = entries.get('manifiesto.json')
  if (
    meta?.format !== 1 ||
    typeof meta.version !== 'string' ||
    !Number.isFinite(Date.parse(meta.date)) ||
    typeof meta.portable !== 'boolean' ||
    !Array.isArray(meta.keys) ||
    meta.keys.length !== entries.size - 1 ||
    new Set(meta.keys).size !== meta.keys.length ||
    !meta.keys.includes('preferencias')
  )
    throw Error(I18n.text('Formato de respaldo incompatible.'))
  const data = {}
  for (const key of meta.keys) {
    if (!keys.includes(key)) throw Error(I18n.text('Archivo desconocido.'))
    data[key] = validate(
      key,
      mapPaths(entries.get(key + '.json'), meta.portable ? home : null, false),
    )
  }
  return { meta, data }
}
async function saveBackup(store, version, file) {
  const data = store.snapshot()
  data.preferencias ??= store.settings()
  const meta = {
    version,
    format: 1,
    date: new Date().toISOString(),
    portable: !!store.base,
    keys: Object.keys(data),
  }
  const zip = new ZipFile()
  let total = 0
  for (const [key, value] of Object.entries({
    manifiesto: meta,
    ...mapPaths(data, store.base, true),
  })) {
    const bytes = Buffer.from(JSON.stringify(value))
    total += bytes.length
    if (total > limit) throw Error(I18n.text('El respaldo supera los 64 MB.'))
    zip.addBuffer(bytes, key + '.json')
  }
  const temp = file + '.' + randomUUID() + '.tmp'
  try {
    const done = pipeline(zip.outputStream, fs.createWriteStream(temp, { flags: 'wx' }))
    zip.end()
    await done
    await loadBackup(temp, store.base)
    fs.renameSync(temp, file)
  } finally {
    fs.rmSync(temp, { force: true })
  }
}
async function automatic(store, version) {
  const dir = path.join(store.dir, I18n.text('Respaldos'))
  fs.mkdirSync(dir, { recursive: true })
  const name = 'auto-' + Date.now() + '-' + randomUUID() + '.zip'
  await saveBackup(store, version, path.join(dir, name))
  const files = fs
    .readdirSync(dir)
    .filter((n) => /^auto-\d{13}-[a-f0-9-]{36}\.zip$/.test(n))
    .sort()
  for (const old of files.slice(0, -3)) fs.unlinkSync(path.join(dir, old))
}
module.exports = { automatic, saveBackup, loadBackup }
