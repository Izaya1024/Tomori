const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { listPackage } = require('@electron/asar')

const folder = path.resolve(__dirname, '../dist/Tomori-win32-x64')
const archive = path.join(folder, 'resources/app.asar')
const forbidden =
  /(^|\/)(?:Datos|Respaldos|portable\.ini|mailmap\.txt|\.env(?:\..*)?|\.git)(\/|$)|\.(?:bundle|cbz|cbr|rar|zip|jpe?g|webp|bak|log|tmp|pem|pfx|key)$/i

function checkFiles(files) {
  for (const file of files) {
    if (forbidden.test(file.replaceAll('\\', '/'))) throw Error('Contenido inesperado: ' + file)
  }
}

for (const item of [
  'Tomori.exe',
  'resources/app.asar',
  'resources/LICENSE',
  'resources/LEEME.txt',
]) {
  const stat = fs.statSync(path.join(folder, item))
  if (!stat.isFile() || !stat.size) throw Error('Archivo de distribución no válido: ' + item)
}
for (const dir of ['locales', 'resources/app.asar.unpacked/node_modules/@img']) {
  if (!fs.readdirSync(path.join(folder, dir)).length) throw Error('Carpeta vacía: ' + dir)
}
checkFiles(fs.readdirSync(folder, { recursive: true }))
checkFiles(listPackage(archive))

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tomori-arranque-'))
try {
  execFileSync(path.join(folder, 'Tomori.exe'), ['--user-data-dir=' + profile, '--smoke-test'], {
    windowsHide: true,
    timeout: 30000,
    stdio: 'inherit',
  })
  console.log('Distribución verificada y arranque correcto.')
} finally {
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
}
