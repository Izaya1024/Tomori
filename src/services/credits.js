const sharp = require('sharp')
const fs = require('node:fs/promises')

const SIDE = 16
const EDGE = 4

const thumbnails = new Map()
function cachedImage(file, stat) {
  return thumbnails.get([file, stat.size, stat.mtimeMs].join('|'))
}
async function describe(page) {
  const stat = await fs.stat(page.file)
  const key = [page.file, stat.size, stat.mtimeMs].join('|')
  if (thumbnails.has(key)) return { ...page, ...thumbnails.get(key) }
  const image = sharp(page.file, { failOn: 'warning' })
  const { width, height, format } = await image.metadata()
  const pixels = await image
    .flatten({ background: 'white' })
    .resize(SIDE, SIDE, {
      fit: 'fill',
    })
    .toColourspace('srgb')
    .raw()
    .toBuffer()
  const data = { width, height, format, ratio: width / height, pixels }
  if (thumbnails.size >= 6000) thumbnails.delete(thumbnails.keys().next().value)
  thumbnails.set(key, data)
  return { ...page, ...data }
}

function similar(a, b, tolerance) {
  if (Math.abs(Math.log(a.ratio / b.ratio)) > 0.1) return false
  let budget = tolerance * a.pixels.length
  for (let i = 0; i < a.pixels.length; i++) {
    budget -= Math.abs(a.pixels[i] - b.pixels[i])
    if (budget < 0) return false
  }
  return true
}

async function features(chapters, progress = () => {}) {
  const pages = chapters.flatMap(({ n, pages }) =>
    pages.map((file, index) => ({
      file,
      chapter: n,
      index,
      remaining: pages.length - index - 1,
    })),
  )
  let next = 0
  let done = 0
  async function worker() {
    while (next < pages.length) {
      const i = next++
      pages[i] = await describe(pages[i])
      progress(++done, pages.length)
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  return pages
}

function cluster(pages, tolerance = 12) {
  const groups = []
  for (const page of pages) {
    const group = groups.find((items) => similar(items[0], page, tolerance))
    if (group) group.push(page)
    else groups.push([page])
  }
  return groups
}

const { createHash } = require('node:crypto')

function signature(page) {
  return createHash('sha256').update(page.pixels).digest('hex')
}

function classify(pages, memory = {}) {
  const results = []
  const candidates = new Set()
  const atEdge = (p) => p.index < EDGE || p.remaining < EDGE
  const detailed = (p) => Math.max(...p.pixels) - Math.min(...p.pixels) > 100
  function add(items, reason, separate, pending) {
    if (!items.length) return
    results.push({
      reason,
      separate,
      pending,
      items: items.map((page) => {
        candidates.add(page.file)
        return { file: page.file, chapter: page.chapter, key: signature(page) }
      }),
    })
  }
  for (const group of cluster(pages)) {
    const unknown = group.filter((p) => memory[signature(p)] === undefined)
    for (const decision of [true, false]) {
      add(
        group.filter((p) => memory[signature(p)] === decision),
        decision ? 'Crédito confirmado' : 'Página protegida',
        decision,
        false,
      )
    }
    if (!unknown.length || new Set(group.map((p) => p.chapter)).size < 2) continue
    // La repetición por sí sola no permite descartar portadas ni separadores en blanco.
    const repeated = unknown.filter(
      (p) => p.index !== 0 && detailed(p) && (p.ratio > 1 || group.every(atEdge)),
    )
    const reliable = repeated.filter((p) => p.ratio > 1 && atEdge(p))
    const automatic = new Set(reliable.map((p) => p.chapter)).size >= 3
    if (automatic) add(reliable, 'Plantilla horizontal repetida en los extremos', true, false)
    add(
      repeated.filter((p) => !automatic || !reliable.includes(p)),
      'Imágenes similares entre capítulos',
      false,
      true,
    )
  }
  const neighbors = new Set(
    pages
      .filter((p) => candidates.has(p.file) && memory[signature(p)] !== false)
      .flatMap((p) => [p.chapter + ':' + (p.index - 1), p.chapter + ':' + (p.index + 1)]),
  )
  for (const page of pages) {
    if (
      !candidates.has(page.file) &&
      page.index &&
      page.ratio > 1 &&
      atEdge(page) &&
      neighbors.has(page.chapter + ':' + page.index)
    ) {
      add([page], 'Página horizontal junto a un posible crédito', false, true)
    }
  }
  return results.sort((a, b) => Number(b.pending) - Number(a.pending))
}
module.exports = { cachedImage, features, classify, signature, cluster }
