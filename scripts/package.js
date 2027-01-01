const { version, author } = require('../package.json')
async function build(out) {
  if (process.platform !== 'win32' || process.arch !== 'x64')
    throw Error('Usa Node.js x64 en Windows para empaquetar Tomori.')
  const { packager } = await import('@electron/packager')
  const [folder] = await packager({
    dir: '.',
    out,
    name: 'Tomori',
    platform: 'win32',
    arch: 'x64',
    icon: 'assets/icons/lantern.ico',
    overwrite: true,
    ignore: /^\/(?!assets(?:\/|$)|src(?:\/|$)|node_modules(?:\/|$)|package\.json$|LICENSE$).+/,
    extraResource: ['LICENSE', 'docs/LEEME.txt'],
    asar: { unpackDir: 'node_modules/@img' },
    appVersion: version,
    buildVersion: version + '.0',
    win32metadata: {
      CompanyName: author,
      FileDescription: 'Tomori – Organizador de mangas',
      ProductName: 'Tomori',
      OriginalFilename: 'Tomori.exe',
    },
  })
  return folder
}
if (require.main === module) build('dist').then(console.log)
module.exports = { build }
