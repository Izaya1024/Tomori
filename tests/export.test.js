const { test } = require('node:test')
const { scan, detect, build } = require('../src/services/core')
const fs = require('node:fs'),
  p = require('node:path'),
  sharp = require('sharp'),
  assert = require('node:assert/strict')
test('Conversión, verificación y recuperación de tomos', async () => {
  const root = fs.mkdtempSync(p.join(require('node:os').tmpdir(), 'tomori-'))
  try {
    const src = p.join(root, 'Capítulo 182.1 — Extra_abc'),
      refs = p.join(root, 'refs')
    fs.mkdirSync(src)
    fs.mkdirSync(refs)
    const page = (color) =>
      sharp({ create: { width: 100, height: 120, channels: 3, background: color } })
    const cover = p.join(root, 'cover.png')
    await page('red').png().toFile(cover)
    await page('white').webp().toFile(p.join(src, '10.webp'))
    await page('black').jpeg().toFile(p.join(src, '2.jpg'))
    await page('black').png().toFile(p.join(refs, 'credit.png'))
    fs.writeFileSync(p.join(src, 'ComicInfo.xml'), '')
    fs.writeFileSync(p.join(src, '.nomedia'), '')
    const folder = p.join(root, 'Portadas')
    fs.mkdirSync(folder)
    for (const name of ['01.jpg', 'Tomo 1.png', 'Vol. 02.webp', 'Volumen 03.jpg', 'ignorar.xml'])
      fs.writeFileSync(p.join(folder, name), '')
    const imported = await require('../src/services/duplicates').importFolder(folder)
    assert.deepEqual(Object.keys(imported), ['1', '2', '3'])
    assert.equal(imported[1].length, 2)
    const { discover } = require('../src/services/collection')
    const parent = p.join(root, 'Series')
    for (const name of ['Uno', 'Dos']) {
      const chapter = p.join(parent, name, 'Capítulo 1')
      fs.mkdirSync(chapter, { recursive: true })
      fs.copyFileSync(cover, p.join(chapter, '1.png'))
    }
    const batch = discover([parent, p.join(parent, 'Uno'), refs])
    assert.deepEqual(batch.items.map((item) => item.series.name).sort(), ['Dos', 'Uno'])
    assert.deepEqual(batch.errors, [])
    const s = scan(root),
      c = s.chapters[0],
      progress = () => {}
    assert.equal(c.n, '182.1')
    assert.equal(c.pages.length, 2)
    const { preflight, gaps } = require('../src/services/preflight')
    assert.equal(gaps(c).length, 1)
    assert.equal(gaps({ pages: ['portada.jpg', 'a01.png', 'b04.jpg'] }).length, 0)
    const config = require('../src/shared/preferences').defaults
    const check = await preflight(
      [{ title: 'Uno', chapters: [c], cover: p.join(root, 'missing.jpg') }],
      [],
      [],
      config,
    )
    assert.equal(check.estimates[0].converted, 1)
    assert.equal(check.estimates[0].pages, 2)
    assert.deepEqual(check.missing, ['Uno'])
    assert.equal(check.errors.length, 0)
    const broken = await preflight(
      [{ title: 'Uno', chapters: [{ n: '1', pages: [p.join(src, 'ComicInfo.xml')] }] }],
      [],
      [],
      config,
    )
    assert.equal(broken.errors.length, 1)
    const matches = await detect(c.pages, refs, 8, progress)
    assert.deepEqual(
      matches.map((m) => m.file),
      [p.join(src, '2.jpg')],
    )
    for (const format of process.env.npm_lifecycle_event === 'test:rar'
      ? ['cbz', 'cbr']
      : ['cbz']) {
      const lang = require('../src/shared/i18n')
      lang.use('en')
      try {
        const english = await build(
          root,
          'English',
          [{ title: 'Volume 1', chapters: [c], cover }],
          [],
          format,
          progress,
          { nameLanguage: 'en', keepFolders: true },
        )
        assert.ok(fs.existsSync(p.join(english, 'Volume 1', 'Chapter 182.1', '0000.jpg')))
        if (format === 'cbz')
          assert.ok(
            fs.readFileSync(p.join(english, 'Volume 1.cbz')).includes('Chapter 182.1/0001.jpg'),
          )
      } finally {
        lang.use('es')
      }
      const dest = await build(
        root,
        'Test',
        [{ title: 'Tomo 1', chapters: [c], cover }],
        [c.pages[0]],
        format,
        progress,
        { keepFolders: true },
      )
      const archive = fs.readFileSync(p.join(dest, 'Tomo 1.' + format))
      assert(fs.existsSync(p.join(dest, 'Papelera', 'Créditos', 'Capítulo 182.1 - 2.jpg')))
      const first = fs.readFileSync(p.join(dest, 'Tomo 1', 'Capítulo 182.1', '0000.jpg'))
      assert.equal((await sharp(first).metadata()).format, 'jpeg')
      if (format === 'cbz')
        assert(
          archive.indexOf(first) > 0 &&
            archive.indexOf(first) < archive.indexOf('Capítulo 182.1/0001.jpg'),
        )
      else assert.equal(archive.subarray(0, 4).toString(), 'Rar!')
      const pagePath = p.join(dest, 'Tomo 1', 'Capítulo 182.1', '0001.jpg')
      const decoded = await sharp(pagePath).raw().toBuffer({ resolveWithObject: true })
      assert.equal((await sharp(pagePath).metadata()).format, 'jpeg')
      assert.equal(decoded.info.width, 100)
      assert.equal(decoded.info.height, 120)
      const verify = require('../src/services/verify').verify
      const target = p.join(dest, 'Tomo 1.' + format)
      const expected = [p.join(p.dirname(pagePath), '0000.jpg'), pagePath]
      await verify(target, p.dirname(p.dirname(pagePath)), expected, false)
      await assert.rejects(verify(target, p.dirname(p.dirname(pagePath)), [pagePath], false))
      const bad = p.join(root, 'Dañado.' + format)
      const corrupt = Buffer.from(archive)
      corrupt[Math.floor(archive.length / 2)] ^= 1
      fs.writeFileSync(bad, corrupt)
      await assert.rejects(verify(bad, p.dirname(p.dirname(pagePath)), expected))
      const multi = await build(
        root,
        'Descartes',
        [
          { title: 'Uno', chapters: [c] },
          { title: 'Dos', chapters: [{ ...c, n: '183' }] },
        ],
        [c.pages[0]],
        format,
        progress,
      )
      const bin = p.join(multi, 'Papelera', 'Créditos')
      assert.deepEqual(fs.readdirSync(bin).sort(), [
        'Capítulo 182.1 - 2.jpg',
        'Capítulo 183 - 2.jpg',
      ])
      for (const file of fs.readdirSync(bin))
        assert.deepEqual(fs.readFileSync(p.join(bin, file)), fs.readFileSync(c.pages[0]))
      const abort = new AbortController()
      const pair = [
        { title: 'Uno', chapters: [c] },
        { title: 'Dos', chapters: [{ ...c, n: '183' }] },
      ]
      const partial = await build(
        root,
        'Cancelar',
        pair,
        [],
        format,
        (n) => {
          if (n === 3) abort.abort()
        },
        { signal: abort.signal, partial: true },
      )
      assert.deepEqual(
        partial.completed.map((b) => b.title),
        ['Uno'],
      )
      assert.deepEqual(fs.readdirSync(partial.out), ['Uno.' + format])
      const kept = fs.readFileSync(p.join(partial.out, 'Uno.' + format))
      await build(root, p.basename(partial.out), pair.slice(1), [], format, progress, {
        overwrite: true,
      })
      assert.deepEqual(kept, fs.readFileSync(p.join(partial.out, 'Uno.' + format)))
      assert.ok(fs.existsSync(p.join(partial.out, 'Dos.' + format)))
      const original = fs.readFileSync(c.pages[0])
      const copy = await build(
        root,
        'Copia',
        [{ title: 'Tomo 1', chapters: [c] }],
        [],
        format,
        progress,
        { keepFolders: true, trash: [[c.pages[1], 'Páginas duplicadas']] },
      )
      assert.deepEqual(
        fs.readFileSync(p.join(copy, 'Tomo 1', 'Capítulo 182.1', '0001.jpg')),
        original,
      )
      assert(
        fs.existsSync(p.join(copy, 'Papelera', 'Páginas duplicadas', 'Capítulo 182.1 - 10.webp')),
      )
      const only = await build(
        root,
        'Solo',
        [{ title: 'Tomo 1', chapters: [c] }],
        [],
        format,
        progress,
      )
      assert.deepEqual(fs.readdirSync(only), ['Tomo 1.' + format])
    }
  } finally {
    await fs.promises.rm(root, { recursive: true, force: true, maxRetries: 3 })
  }
})

test('La papelera conserva ambos descartes si coinciden los nombres', () => {
  const { publish } = require('../src/services/output')
  const root = fs.mkdtempSync(p.join(require('node:os').tmpdir(), 'tomori-bin-'))
  try {
    const session = {}
    for (const value of ['uno', 'dos']) {
      const stage = p.join(root, value)
      const dir = p.join(stage, 'Papelera', 'Portadas repetidas')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(p.join(dir, 'Capítulo 1 - 001.webp'), value)
      publish(stage, root, 'cbz', session)
    }
    const dir = p.join(root, 'Papelera', 'Portadas repetidas')
    assert.equal(fs.readFileSync(p.join(dir, 'Capítulo 1 - 001.webp'), 'utf8'), 'uno')
    assert.equal(fs.readFileSync(p.join(dir, 'Capítulo 1 - 001 (2).webp'), 'utf8'), 'dos')
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
