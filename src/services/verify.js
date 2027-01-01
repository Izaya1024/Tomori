const I18n = require('../shared/i18n')
const fs = require('node:fs')
const path = require('node:path')
const { crc32 } = require('node:zlib')
const sharp = require('sharp')
const zip = require('yauzl')
const run = require('node:util').promisify(require('node:child_process').execFile)
const rar = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'WinRAR', 'Rar.exe')

function checkNames(actual, expected) {
  if (actual.length !== expected.length || actual.some((name, i) => name !== expected[i])) {
    throw Error(
      I18n.text('La estructura o el orden de las páginas del tomo no coincide con lo previsto.'),
    )
  }
}

async function verify(file, dir, files, full = true, signal) {
  const expected = files.map((f) => path.relative(dir, f).split(path.sep).join('/'))
  const names = []
  if (file.endsWith('.cbz')) {
    const archive = await zip.openPromise(file, { lazyEntries: true, autoClose: false })
    try {
      for await (const entry of archive.eachEntry()) {
        signal?.throwIfAborted()
        names.push(entry.fileName)
        if (!full) continue
        const stream = await archive.openReadStreamPromise(entry)
        let crc = 0
        for await (const chunk of stream) {
          signal?.throwIfAborted()
          crc = crc32(chunk, crc)
        }
        const original = files[names.length - 1]
        let sourceCrc = 0
        if (original) {
          for await (const chunk of fs.createReadStream(original, { signal }))
            sourceCrc = crc32(chunk, sourceCrc)
        }
        if (!original || crc !== sourceCrc || crc !== entry.crc32)
          throw Error(I18n.text('Página dañada en el CBZ · ') + entry.fileName)
      }
    } finally {
      archive.close()
    }
  } else {
    const opts = { windowsHide: true, signal, encoding: 'buffer' }
    const { stdout } = await run(rar, ['lb', '-cfg-', '-scur', file], opts)
    const listing = stdout
      .toString('utf16le')
      .replace(/^\uFEFF/, '')
      .trim()
    names.push(...listing.split(/\r?\n/).map((name) => name.replaceAll('\\', '/')))
    if (full) await run(rar, ['t', '-cfg-', '-idq', file], opts)
  }
  checkNames(names, expected)
  if (full) {
    for (const image of files) {
      signal?.throwIfAborted()
      const jpg = sharp(image, { failOn: 'warning' })
      if ((await jpg.metadata()).format !== 'jpeg')
        throw Error(I18n.text('JPEG no válido · ') + path.basename(image))
      await jpg.resize(1, 1).raw().toBuffer()
    }
  }
}
module.exports = { verify, rar }
