const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')
const dir = path.join(__dirname, '../assets/icons')
const save = (name, data) => fs.writeFileSync(path.join(dir, name), data)
const svg = fs.readFileSync(path.join(dir, 'lantern.svg'), 'utf8')
const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]

// En los tamaños pequeños, dos pliegues amplios conservan la silueta del libro.
const compact = svg
  .replace(
    /<g fill="#f56b48">[\s\S]*?<\/g>/,
    '<path fill="#f56b48" d="M9 52Q44 51 60 70V85Q34 65 5 76Q2 66 9 52M119 52Q84 51 68 70V85Q94 65 123 76Q126 66 119 52M6 83Q36 73 60 94V113L30 110Q13 102 6 83M122 83Q92 73 68 94V113L98 110Q115 102 122 83"/>',
  )
  .replace('stroke-width="4"', 'stroke-width="7"')
function raster(size) {
  return sharp(Buffer.from(size < 32 ? compact : svg), { density: 576 })
    .resize(size, size)
    .png()
    .toBuffer()
}
async function generate() {
  save('lantern-mono.svg', svg.replaceAll(/#fff0d8|#f56b48/g, 'currentColor'))
  const mark = svg.replace('<svg ', '<svg x="4" y="4" ')
  save(
    'tomori.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 511 136" width="511" height="136">\n' +
      mark +
      '<g fill="none" stroke="#fff0d8" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M159 34h54m-27 0v72M290 106V60m0 17c0-24 34-24 34-1v30m0-29c0-24 34-24 34-1v30M455 106V60m0 19q1-19 18-19M498 60v46"/><circle cx="236" cy="83" r="23"/><circle cx="407" cy="83" r="23"/></g><circle fill="#fff0d8" cx="498" cy="33" r="9"/></svg>\n',
  )
  save('lantern.png', await raster(512))
  const images = await Promise.all(sizes.map(raster))
  const header = Buffer.alloc(6 + 16 * sizes.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  images.forEach((image, i) => {
    const pos = 6 + 16 * i
    header[pos] = header[pos + 1] = sizes[i] % 256
    header.writeUInt16LE(1, pos + 4)
    header.writeUInt16LE(32, pos + 6)
    header.writeUInt32LE(image.length, pos + 8)
    header.writeUInt32LE(offset, pos + 12)
    offset += image.length
  })
  save('lantern.ico', Buffer.concat([header, ...images]))
}
generate().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
