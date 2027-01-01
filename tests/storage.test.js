const { test } = require('node:test')
const { build } = require('../src/services/core')
const fs = require('node:fs'),
  p = require('node:path'),
  sharp = require('sharp'),
  assert = require('node:assert/strict')
test('Preferencias, sesión y respaldos', async (t) => {
  const pref = require('../src/shared/preferences')
  const { storage, restore } = require('../src/services/storage')
  const root = fs.mkdtempSync(p.join(require('node:os').tmpdir(), 'prefs-test-'))
  try {
    const store = storage(root)
    const config = pref.validate({
      pattern: '{manga} - Tomo {numero:02} [{inicio}-{fin}]',
      quality: 82,
    })
    assert.equal(
      pref.title(config.pattern, 'Serie', 2, [{ n: '9.5' }, { n: '18' }]),
      'Serie - Tomo 02 [9.5-18]',
    )
    assert.throws(() => pref.validate({ pattern: '../{numero}' }))
    assert.throws(() => pref.validate({ quality: 101 }))
    store.write('preferencias', config)
    store.write('preferencias', { ...config, format: 'CBR' })
    assert.equal(store.settings().format, 'CBR')
    fs.writeFileSync(p.join(root, 'preferencias.json'), '{')
    const warn = t.mock.method(console, 'warn', () => {})
    assert.deepEqual(store.settings(), config)
    assert.equal(warn.mock.callCount(), 1)
    warn.mock.restore()
    const src = p.join(root, 'fuente')
    fs.mkdirSync(src)
    const jpg = p.join(src, '1.jpg')
    const webp = p.join(src, '2.webp')
    const page = sharp({ create: { width: 200, height: 200, channels: 3, background: '#465acf' } })
    await page.clone().jpeg().toFile(jpg)
    await page.clone().webp().toFile(webp)
    const chapter = { n: '1', pages: [jpg, webp] }
    const books = [{ title: 'Tomo 1', chapters: [chapter] }]
    const state = {
      name: 'Serie',
      dir: src,
      books: [{ title: 'Uno', chapters: ['1'], cover: jpg }],
      preferences: config,
      skip: [webp],
    }
    store.write('sesion', state)
    const restored = restore(store.session(), { chapters: [chapter] }, src)
    assert.equal(restored.books[0].chapters[0], chapter)
    assert.deepEqual(restored.skip, [webp])
    const session = {
      name: 'Dos series',
      index: 1,
      items: [state, { ...state, name: 'Otra', dir: root, checked: false }],
    }
    store.write('sesion', session)
    assert.deepEqual(store.session(), session)
    store.discard()
    assert.equal(store.session(), null)
    const exportBooks = (opts) => build(root, 'Serie', books, [jpg], 'cbz', () => {}, opts)
    const out = await exportBooks({ keepFolders: true, quality: 82 })
    assert.equal(p.basename(out), 'Serie')
    assert.equal(p.basename(await exportBooks({ bin: false })), 'Serie (2)')
    assert(!fs.existsSync(p.join(root, 'Serie (2)', 'Papelera')))
    const previous = fs.readFileSync(p.join(out, 'Tomo 1.cbz'))
    assert.equal(await exportBooks({ overwrite: true, quality: 55 }), out)
    assert.deepEqual(previous, fs.readFileSync(p.join(out, 'Respaldo', 'Tomo 1.cbz')))
    assert(fs.existsSync(p.join(out, 'Papelera (2)')))
    assert.notDeepEqual(previous, fs.readFileSync(p.join(out, 'Tomo 1.cbz')))
    await assert.rejects(build(root, 'fuente', books, [], 'cbz', () => {}, { overwrite: true }))
  } finally {
    await fs.promises.rm(root, { recursive: true, force: true, maxRetries: 3 })
  }
})
