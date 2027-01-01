const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const sharp = require('sharp')

test('Sin WinRAR se rechaza CBR y se puede generar un CBZ verificado', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tomori-sin-rar-'))
  const original = process.env.ProgramFiles
  t.after(() => {
    if (original === undefined) delete process.env.ProgramFiles
    else process.env.ProgramFiles = original
    fs.rmSync(root, { recursive: true, force: true })
  })

  // Node ejecuta cada archivo de pruebas en un proceso distinto. La ruta se resuelve al importar.
  process.env.ProgramFiles = root
  const { preflight } = require('../src/services/preflight')
  const { build } = require('../src/services/core')
  const { defaults } = require('../src/shared/preferences')
  const page = path.join(root, '001.webp')
  await sharp({ create: { width: 32, height: 48, channels: 3, background: 'white' } })
    .webp()
    .toFile(page)
  const books = [{ title: 'Tomo 1', chapters: [{ n: '1', pages: [page] }] }]
  const check = (format) => preflight(books, [], [], { ...defaults, format })
  const exportAs = (format) => build(root, 'Serie', books, [], format, () => {})

  assert.match((await check('CBR')).errors.join(' '), /WinRAR/)
  await assert.rejects(exportAs('cbr'), /WinRAR/)
  assert.deepEqual((await check('CBZ')).errors, [])
  const output = await exportAs('cbz')
  assert.ok(fs.statSync(path.join(output, 'Tomo 1.cbz')).size > 0)
})
