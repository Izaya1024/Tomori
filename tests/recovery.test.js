const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const sharp = require('sharp')
const { scan, build } = require('../src/services/core')
const { preflight } = require('../src/services/preflight')
const { defaults } = require('../src/shared/preferences')

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tomori-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const chapter = path.join(root, 'Capítulo 1 - 桜')
  fs.mkdirSync(chapter)
  return { root, chapter }
}

test('Una carpeta con metadatos de Mihon y sin imágenes no cuenta como capítulo', (t) => {
  const { root, chapter } = fixture(t)
  for (const name of ['.nomedia', 'ComicInfo.xml']) fs.writeFileSync(path.join(chapter, name), '')
  assert.throws(() => scan(root), { code: 'NO_CHAPTERS' })
})

test('Una imagen corrupta se identifica y no deja un tomo parcial', async (t) => {
  const { root, chapter } = fixture(t)
  const file = path.join(chapter, '001.webp')
  fs.writeFileSync(file, 'incompleta')
  const books = [{ title: 'Tomo 1', chapters: scan(root).chapters }]
  const { errors } = await preflight(books, [], [], defaults)
  assert.ok(errors.some((message) => message.includes('001.webp')))
  await assert.rejects(build(root, '桜', books, [], 'cbz', () => {}))
  assert.equal(fs.existsSync(path.join(root, '桜')), false)
  assert.equal(fs.readFileSync(file, 'utf8'), 'incompleta')
})

test('Si desaparece el origen durante la exportación se conserva el destino previo', async (t) => {
  const { root, chapter } = fixture(t)
  const source = path.join(chapter, '001.png')
  await sharp({ create: { width: 16, height: 16, channels: 3, background: 'white' } })
    .png()
    .toFile(source)
  const next = path.join(chapter, '002.png')
  fs.copyFileSync(source, next)
  const books = [{ title: 'Tomo 1', chapters: scan(root).chapters }]
  const output = path.join(root, '桜')
  fs.mkdirSync(output)
  const prior = path.join(output, 'Tomo 1.cbz')
  fs.writeFileSync(prior, 'anterior')
  const result = await build(
    root,
    '桜',
    books,
    [],
    'cbz',
    (n) => {
      if (n === 1) fs.unlinkSync(next)
    },
    { overwrite: true, partial: true },
  )
  assert.ok(result.error)
  assert.deepEqual(result.completed, [])
  assert.deepEqual(fs.readdirSync(output), ['Tomo 1.cbz'])
  assert.equal(fs.readFileSync(prior, 'utf8'), 'anterior')
})
