const I18n = require('../shared/i18n')
const fs = require('node:fs'),
  p = require('node:path'),
  sharp = require('sharp'),
  yazl = require('yazl')
const { pipeline } = require('node:stream/promises')
const run = require('node:util').promisify(require('node:child_process').execFile)
const { verify, rar } = require('./verify')
sharp.cache(false)
const sort = (a, b) => a.localeCompare(b, 'es', { numeric: true })
function images(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((f) => f.isFile() && /\.(jpg|jpeg|png|webp|gif|tiff?|avif)$/i.test(f.name))
    .map((f) => p.join(dir, f.name))
    .sort(sort)
}
function scan(dir) {
  const chapters = [],
    ignored = [],
    empty = []
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue
    const m =
      d.name.match(/(?:cap(?:[íi]tulo)?\.?|chapter|ch\.?)\s*#?\s*(\d+(?:[.,]\d+)?)/i) ||
      d.name.match(/^(?:.*?#)?(\d+(?:[.,]\d+)?)/)
    const pages = images(p.join(dir, d.name))
    if (m && !pages.length) empty.push(d.name)
    if (!m || !pages.length) {
      ignored.push(d.name)
      continue
    }
    const n = m[1].replace(',', '.').replace(/^0+(?=\d)/, '')
    if (chapters.some((c) => c.n === n)) throw Error(I18n.text('Capítulo duplicado: ') + n)
    chapters.push({ n, pages })
  }
  chapters.sort((a, b) => sort(a.n, b.n))
  if (!chapters.length)
    throw Object.assign(
      Error(I18n.text('Selecciona la carpeta de la serie que contiene las carpetas de capítulos.')),
      { code: 'NO_CHAPTERS' },
    )
  return { name: p.basename(dir), chapters, ignored, empty }
}
async function fingerprint(file) {
  const buf = await sharp(file)
    .flatten({ background: 'white' })
    .resize(9, 8, { fit: 'fill' })
    .greyscale()
    .raw()
    .toBuffer()
  let bits = 0n
  for (let i = 0; i < 72; i++) if (i % 9 !== 8) bits = bits * 2n + BigInt(buf[i] > buf[i + 1])
  return { bits, buf }
}
function distance(a, b) {
  let x = a.bits ^ b.bits,
    count = 0
  while (x) {
    x &= x - 1n
    count++
  }
  const delta = a.buf.reduce((sum, v, i) => sum + Math.abs(v - b.buf[i]), 0) / 72
  return Math.max(count, Math.round(delta / 3))
}
async function detect(files, dir, limit, progress) {
  const refs = []
  for (const f of images(dir)) refs.push([f, await fingerprint(f)])
  if (!refs.length) throw Error(I18n.text('No hay referencias en esa carpeta.'))
  const matches = []
  for (const [i, file] of files.entries()) {
    const hash = await fingerprint(file)
    let best = Infinity,
      ref
    for (const [r, h] of refs) {
      const d = distance(hash, h)
      if (d < best) {
        best = d
        ref = r
      }
    }
    if (best <= limit) matches.push({ file, ref, best })
    progress(i + 1, files.length)
  }
  return matches
}
async function jpg(file, dest, quality = 94) {
  const img = sharp(file)
  if ((await img.metadata()).format === 'jpeg') {
    await img.resize(1, 1).toBuffer()
    fs.copyFileSync(file, dest)
  } else await img.flatten({ background: 'white' }).jpeg({ quality }).toFile(dest)
}
async function build(root, series, books, skip, format, progress, options = {}) {
  const trash = new Map(options.trash || [])
  const chapterLabel = options.nameLanguage === 'en' ? 'Chapter ' : 'Capítulo '
  const categories = new Set(['Portadas repetidas', 'Páginas duplicadas'])
  const error = require('../shared/volumes').validate(books)
  if (error) throw Error(error)
  if (!['cbz', 'cbr'].includes(format)) throw Error(I18n.text('Formato no válido'))
  if (format === 'cbr' && !fs.existsSync(rar))
    throw Error(I18n.text('Instala WinRAR en Archivos de programa para crear CBR.'))
  if (!series || p.basename(series) !== series || ['.', '..'].includes(series))
    throw Error(I18n.text('Nombre de serie no válido.'))
  const output = require('./output')
  const targetDir = p.join(root, series)
  if (options.overwrite && !output.canReplace(targetDir, books))
    throw Error(I18n.text('No se puede reemplazar una carpeta de origen.'))
  const out = options.overwrite ? targetDir : output.uniqueDirectory(root, series)
  const signal = options.signal
  const excluded = new Set(skip)
  const completed = []
  const publication = {}
  let stage
  let done = 0,
    total = books.flatMap((b) => b.chapters).reduce((s, c) => s + c.pages.length, 0)
  try {
    for (const book of books) {
      signal?.throwIfAborted()
      stage = fs.mkdtempSync(p.join(out, '.tomori-'))
      const dir = p.join(stage, book.title)
      fs.mkdirSync(dir)
      const files = []
      async function add(src, name) {
        const dest = p.join(dir, name)
        fs.mkdirSync(p.dirname(dest), { recursive: true })
        await jpg(src, dest, options.quality)
        files.push(dest)
      }
      if (book.cover) await add(book.cover, p.join(chapterLabel + book.chapters[0].n, '0000.jpg'))
      for (const c of book.chapters) {
        let i = 0
        const folder = chapterLabel + c.n
        for (const src of c.pages) {
          signal?.throwIfAborted()
          if (src === book.cover) {
            progress(++done, total)
            continue
          } else if (excluded.has(src) || trash.has(src)) {
            if (options.bin === false) {
              progress(++done, total)
              continue
            }
            const category = categories.has(trash.get(src)) ? trash.get(src) : 'Créditos'
            const bin = p.join(stage, 'Papelera', category)
            fs.mkdirSync(bin, { recursive: true })
            const dest = output.discardPath(bin, folder + ' - ' + p.basename(src))
            fs.copyFileSync(src, dest, fs.constants.COPYFILE_EXCL)
          } else await add(src, p.join(folder, String(++i).padStart(4, '0') + '.jpg'))
          progress(++done, total)
        }
        if (!i && c.pages.includes(book.cover) && c !== book.chapters[0])
          await add(book.cover, p.join(folder, '0001.jpg'))
        else if (!i && !(book.cover && c === book.chapters[0]))
          throw Error(folder + I18n.text(' quedaría vacío. Revisa los créditos.'))
      }
      const target = dir + '.' + format
      signal?.throwIfAborted()
      await archive(dir, target, files, format, signal)
      const expected = book.chapters.flatMap((chapter, index) => {
        const names = []
        if (!index && book.cover) names.push('0000.jpg')
        const count = chapter.pages.filter(
          (src) => src !== book.cover && !excluded.has(src) && !trash.has(src),
        ).length
        for (let n = 1; n <= count; n++) names.push(String(n).padStart(4, '0') + '.jpg')
        if (!names.length && chapter.pages.includes(book.cover)) names.push('0001.jpg')
        return names.map((name) => p.join(dir, chapterLabel + chapter.n, name))
      })
      await verify(target, dir, expected, options.full !== false, signal)
      signal?.throwIfAborted()
      const bytes = fs.statSync(target).size
      if (!options.keepFolders) {
        for (const file of files) fs.unlinkSync(file)
        for (const folder of new Set(files.map((file) => p.dirname(file)))) fs.rmdirSync(folder)
        fs.rmdirSync(dir)
      }
      output.publish(stage, out, format, publication)
      stage = null
      completed.push({ title: book.title, bytes, pages: files.length })
    }
    return options.partial ? { out, completed } : out
  } catch (e) {
    if (stage) await fs.promises.rm(stage, { recursive: true, force: true, maxRetries: 5 })
    if (!completed.length && !options.overwrite && !fs.readdirSync(out).length) fs.rmdirSync(out)
    if (options.partial)
      return {
        out: completed.length ? out : null,
        completed,
        error: signal?.aborted ? I18n.text('Exportación cancelada') : e.message,
      }
    throw e
  }
}
async function archive(dir, target, files, format, signal) {
  if (format === 'cbz') {
    const z = new yazl.ZipFile()
    const writing = pipeline(z.outputStream, fs.createWriteStream(target), { signal })
    z.on('error', (e) => z.outputStream.destroy(e))
    files.forEach((file) =>
      z.addFile(file, p.relative(dir, file).split(p.sep).join('/'), { compress: false }),
    )
    z.end()
    await writing
  } else {
    const list = p.resolve(dir, 'orden.txt')
    const output = p.resolve(target + '.rar')
    fs.writeFileSync(list, files.map((f) => p.relative(dir, f)).join('\r\n'), 'utf8')
    try {
      const opts = { cwd: dir, windowsHide: true, signal }
      await run(rar, ['a', '-cfg-', '-scfl', '-ds', '-m0', '-idq', output, '@orden.txt'], opts)

      fs.renameSync(output, target)
    } finally {
      fs.unlinkSync(list)
    }
  }
}
module.exports = { scan, detect, build, archive }
