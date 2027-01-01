const I18n = require('../shared/i18n')
const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')
const { cachedImage } = require('./credits')
const { rar } = require('./verify')

function gaps(chapter) {
  const notes = []
  let last
  for (const file of chapter.pages) {
    const match = path.parse(file).name.match(/^(.*?)(\d+)$/)
    if (match && last && match[1] === last[1] && Number(match[2]) > Number(last[2]) + 1) {
      notes.push({
        chapter: chapter.n,
        text:
          I18n.text('Capítulo ') +
          chapter.n +
          I18n.text(' · Posible salto entre ') +
          last[0] +
          I18n.text(' y ') +
          match[0],
      })
    }
    last = match
  }
  return notes
}

const cache = new Map()
async function inspect(file, quality, sample) {
  const stat = await fs.promises.stat(file)
  const key = [file, stat.size, stat.mtimeMs, quality].join('|')
  let data = cache.get(key)
  if (!data) {
    let metadata = cachedImage(file, stat)
    if (!metadata) {
      const image = sharp(file, { failOn: 'warning' })
      metadata = await image.metadata()
      await image.resize(1, 1).raw().toBuffer()
    }
    const { format, width, height } = metadata
    data = { size: stat.size, jpeg: format === 'jpeg', pixels: width * height }
    if (cache.size >= 16000) cache.delete(cache.keys().next().value)
    cache.set(key, data)
  }
  if (sample && !data.jpeg && !data.encoded) {
    data.encoded = (
      await sharp(file).flatten({ background: 'white' }).jpeg({ quality }).toBuffer()
    ).length
  }
  return data
}

async function preflight(books, skip, trash, config, signal, progress = () => {}) {
  const excluded = new Set(skip),
    copies = new Map(trash)
  const errors = [],
    warnings = [],
    estimates = [],
    missing = []
  if (config.format === 'CBR' && !fs.existsSync(rar))
    errors.push(I18n.text('Se necesita WinRAR para exportar CBR.'))
  const total = books.reduce((n, b) => n + b.chapters.reduce((m, c) => m + c.pages.length, 0), 0)
  let done = 0
  for (const book of books) {
    let cover = book.cover
    if (cover && !fs.existsSync(cover)) {
      warnings.push({
        action: 'manage',
        text: book.title + I18n.text(' · Falta la portada. Se usará la primera página.'),
      })
      missing.push(book.title)
      cover = null
    }
    const row = {
      title: book.title,
      pages: 0,
      converted: 0,
      credits: 0,
      duplicates: 0,
      bytes: 0,
      bin: 0,
      chapters: book.chapters.length,
    }
    let pixels = 0,
      sampled = 0,
      encoded = 0
    const step = Math.max(1, Math.ceil(book.chapters.reduce((n, c) => n + c.pages.length, 0) / 4))
    let nextSample = 0
    async function count(file, discard = false) {
      signal?.throwIfAborted()
      try {
        const sample = !discard && row.pages >= nextSample && nextSample < 4 * step
        const data = await inspect(file, config.quality, sample)
        if (sample && !data.jpeg) nextSample += step
        if (discard) {
          if (config.trash) row.bin += data.size
          if (excluded.has(file)) row.credits++
          else row.duplicates++
          return
        }
        row.pages++
        if (data.jpeg) row.bytes += data.size
        else {
          row.converted++
          pixels += data.pixels
          if (sample && data.encoded) {
            sampled += data.pixels
            encoded += data.encoded
          }
        }
      } catch {
        errors.push(
          book.title +
            I18n.text(' · Imagen dañada o inaccesible · ') +
            path.basename(path.dirname(file)) +
            ' / ' +
            path.basename(file),
        )
      }
    }
    if (cover) await count(cover)
    for (const chapter of book.chapters) {
      warnings.push(...gaps(chapter))
      let kept = 0
      for (const file of chapter.pages) {
        if (file !== cover) {
          const discard = excluded.has(file) || copies.has(file)
          if (!discard) kept++
          await count(file, discard)
        }
        if (++done % 8 === 0 || done === total) progress(done, total)
      }
      if (!kept) {
        if (!chapter.pages.includes(cover))
          errors.push(I18n.text('Capítulo ') + chapter.n + I18n.text(' vacío.'))
        else if (chapter !== book.chapters[0]) await count(cover)
      }
    }
    row.bytes += Math.ceil((pixels * encoded) / (sampled || 1)) + row.pages * 220 + 256
    estimates.push(row)
  }
  return { warnings, errors, estimates, missing }
}
module.exports = { preflight, gaps }
