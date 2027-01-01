const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { pipeline } = require('node:stream/promises')
const { ZipFile } = require('yazl')
const { build } = require('./package')
const { version } = require('../package.json')

async function release() {
  const dest = path.resolve('dist', version)
  if (fs.existsSync(dest))
    throw Error(
      'Ya existe ' + dest + '. Conserva la versión anterior en otra ubicación antes de repetir.',
    )
  fs.mkdirSync('dist', { recursive: true })
  const temp = fs.mkdtempSync(path.resolve('dist', '.release-'))
  try {
    const folder = await build(temp)
    fs.copyFileSync(path.join(folder, 'resources', 'LEEME.txt'), path.join(folder, 'LEEME.txt'))
    for (const file of ['Tomori.exe', 'resources/app.asar', 'resources/LICENSE'])
      fs.accessSync(path.join(folder, file))
    const output = path.join(temp, 'salida')
    fs.mkdirSync(output)
    const name = 'Tomori-' + version + '-Windows-x64.zip'
    const file = path.join(output, name)
    const zip = new ZipFile()
    const entries = fs.readdirSync(folder, { recursive: true }).sort()
    for (const entry of entries) {
      const src = path.join(folder, entry)
      const stat = fs.lstatSync(src)
      if (stat.isSymbolicLink() || /^(Datos|portable\.ini)(\\|$)/i.test(entry))
        throw Error('Contenido inesperado: ' + entry)
      if (stat.isFile()) zip.addFile(src, 'Tomori/' + entry.split(path.sep).join('/'))
    }
    zip.on('error', (error) => zip.outputStream.destroy(error))
    const writing = pipeline(zip.outputStream, fs.createWriteStream(file))
    zip.end()
    await writing
    const hash = createHash('sha256')
    for await (const data of fs.createReadStream(file)) hash.update(data)
    fs.writeFileSync(path.join(output, 'SHA256SUMS.txt'), hash.digest('hex') + '  ' + name + '\n')
    fs.renameSync(output, dest)
    console.log('Distribución preparada en ' + dest)
  } finally {
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 })
  }
}
release().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
