const { createHash } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const { cluster } = require('./credits')

function coverCandidate({ index, ratio, pixels }) {
  if (index !== 0 || ratio < 0.48 || ratio > 0.88) return false
  let colored = 0
  for (let i = 0; i < pixels.length; i += 3) {
    const [r, g, b] = pixels.subarray(i, i + 3)
    if (Math.max(r, g, b) - Math.min(r, g, b) > 25) colored++
  }
  return colored > pixels.length / 48 && Math.max(...pixels) - Math.min(...pixels) > 100
}

async function duplicates(pages) {
  const candidates = []
  for (const group of cluster(pages, 8)) {
    if (group.length < 2) continue
    const items = []
    for (const page of group) {
      // Solo las copias idénticas pueden pasar a la papelera sin revisión.
      const bytes = await fs.readFile(page.file)
      const hash = createHash('sha256').update(bytes).digest('hex')
      const { file, chapter, index, width, height } = page
      items.push({ file, chapter, index, width, height, hash, cover: coverCandidate(page) })
    }
    candidates.push(items)
  }
  return candidates
}

async function importFolder(dir) {
  const result = {}
  for (const f of await fs.readdir(dir, { withFileTypes: true })) {
    if (!f.isFile()) continue
    const match = f.name.match(
      /^(?:tomo|vol(?:umen|ume)?\.?)?\s*0*([1-9]\d*)\.(?:webp|jpe?g|png|avif|tiff?|gif)$/i,
    )
    if (match) (result[match[1]] ??= []).push(path.join(dir, f.name))
  }
  return result
}
module.exports = { duplicates, importFolder }
