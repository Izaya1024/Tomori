const fs = require('node:fs')
const path = require('node:path')
const output = path.resolve(__dirname, '../dist/Tomori-win32-x64')
if (['Datos', 'portable.ini'].some((name) => fs.existsSync(path.join(output, name)))) {
  console.error(
    'Hay datos portables en la carpeta de salida. Conserva esa carpeta en otra ubicación antes de empaquetar.',
  )
  process.exitCode = 1
}
