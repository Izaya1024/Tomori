const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const { storage } = require('../src/services/storage')
const { locations, migrate } = require('../src/services/storage-mode')
const { mapPaths, replace } = require('../src/services/profile')
const { saveBackup, loadBackup, automatic } = require('../src/services/backup')
const { defaults } = require('../src/shared/preferences')
const version = '0.9.0'
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tomori-datos-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }))
  const loc = locations(path.join(root, 'Tomori'), path.join(root, 'local'))
  const dir = path.join(root, 'Mangas', '日本語')
  const file = path.join(dir, 'Capítulo 1', '001.jpg')
  const preferences = { ...defaults, directory: path.join(root, 'Salida'), destination: 'fixed' }
  const local = storage(loc.local)
  local.write('preferencias', preferences)
  local.write('sesion', {
    name: 'Edición',
    index: 0,
    items: [
      {
        name: '日本語',
        dir,
        preferences,
        books: [{ title: 'Tomo 1', cover: file, decisions: { [file]: true }, chapters: ['1'] }],
        skip: [file],
        reviews: [{ items: [{ file }] }],
        pending: [file],
      },
    ],
  })
  local.write('credits-v1', { ['a'.repeat(64)]: true })
  local.write('rutas', { source: dir, output: preferences.directory })
  return { root, loc, local }
}
test('Migración en ambos sentidos y elección de los datos existentes', async (t) => {
  const { loc, local } = fixture(t)
  await migrate(loc, local, version)
  assert.ok(fs.existsSync(loc.marker))
  const portable = storage(loc.portable, { base: loc.home })
  assert.deepEqual(portable.snapshot(), local.snapshot())
  portable.write('preferencias', { ...defaults, size: 8 })
  await migrate(loc, portable, version, true)
  assert.equal(fs.existsSync(loc.marker), false)
  assert.equal(local.settings().size, 10)
  await migrate(loc, local, version, true)
  assert.equal(portable.settings().size, 8)
  await migrate(loc, portable, version)
  assert.equal(local.settings().size, 8)
})
test('Las rutas portables se resuelven desde la nueva ubicación', async (t) => {
  const { loc, local, root } = fixture(t)
  await migrate(loc, local, version)
  const portable = storage(loc.portable, { base: loc.home })
  const content = fs.readFileSync(path.join(loc.portable, 'sesion.json'), 'utf8')
  assert.ok(!content.includes(JSON.stringify(root).slice(1, -1)))
  const moved = path.join(root, 'otra', 'Tomori')
  const data = mapPaths(JSON.parse(content), moved, false)
  const item = data.items[0]
  assert.equal(item.dir, path.join(root, 'otra', 'Mangas', '日本語'))
  assert.equal(item.books[0].cover, item.reviews[0].items[0].file)
  assert.equal(item.skip[0], Object.keys(item.books[0].decisions)[0])
  const backup = path.join(root, 'manual.zip')
  await saveBackup(portable, version, backup)
  const loaded = await loadBackup(backup, moved)
  assert.deepEqual(loaded.data.sesion, data)
  if (process.platform === 'win32')
    assert.equal(mapPaths({ dir: 'F:\\Manga' }, 'E:\\Tomori', true).dir, 'F:\\Manga')
})
test('Se conservan tres automáticos y todos los respaldos manuales', async (t) => {
  const { local } = fixture(t)
  const dir = path.join(local.dir, 'Respaldos')
  await automatic(local, version)
  const manual = path.join(dir, 'manual.zip')
  await saveBackup(local, version, manual)
  for (let i = 0; i < 4; i++) await automatic(local, version)
  assert.equal(fs.readdirSync(dir).length, 4)
  const { data } = await loadBackup(manual)
  assert.deepEqual(data, local.snapshot())
  local.discard()
  replace(local.dir, data)
  assert.deepEqual(local.snapshot(), data)
  fs.writeFileSync(manual, 'incompleto')
  await assert.rejects(loadBackup(manual))
})
test('Solo lectura conserva la sesión y las preferencias en memoria', async (t) => {
  const { loc, local } = fixture(t)
  const old = local.snapshot()
  const temp = storage(loc.local, { readOnly: true })
  temp.discard()
  temp.write('preferencias', { ...defaults, size: 3 })
  assert.equal(temp.session(), null)
  assert.equal(temp.settings().size, 3)
  await assert.rejects(migrate(loc, temp, version))
  assert.deepEqual(local.snapshot(), old)
})
test('Una escritura fallida revierte todos los datos del destino', (t) => {
  const { local } = fixture(t)
  const old = local.snapshot()
  const rename = fs.renameSync
  let failed = false
  const stub = t.mock.method(fs, 'renameSync', (a, b) => {
    if (!failed && path.basename(b) === 'sesion.json') {
      failed = true
      throw Error('Fallo simulado')
    }
    return rename(a, b)
  })
  assert.throws(
    () => replace(local.dir, { ...old, preferencias: { ...defaults, size: 5 } }),
    /Fallo simulado/,
  )
  stub.mock.restore()
  assert.deepEqual(storage(local.dir).snapshot(), old)
})

test('La carpeta de salida solo se abre automáticamente si se activa la opción', () => {
  const { validate } = require('../src/shared/preferences')
  assert.equal(validate({}).autoOpenOutput, false)
  assert.equal(validate({ openOutput: true }).autoOpenOutput, false)
  assert.equal(validate({ autoOpenOutput: true }).autoOpenOutput, true)
})
