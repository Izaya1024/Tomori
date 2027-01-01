const { shell, clipboard } = require('electron')
const fs = require('node:fs')
const sharp = require('sharp')
const { rar } = require('../services/verify')
const I18n = require('../shared/i18n')

const links = new Map([
  ['repo', 'https://github.com/Izaya1024/Tomori'],
  ['issues', 'https://github.com/Izaya1024/Tomori/issues'],
  ['electron', 'https://github.com/electron/electron/blob/main/LICENSE'],
  ['sharp', 'https://github.com/lovell/sharp/blob/main/LICENSE'],
  ['yazl', 'https://github.com/thejoshwolfe/yazl/blob/master/LICENSE'],
  ['yauzl', 'https://github.com/thejoshwolfe/yauzl/blob/master/LICENSE'],
  ['nunito', 'https://github.com/google/fonts/blob/main/ofl/nunito/OFL.txt'],
])
module.exports = function information(ipc, store) {
  function diagnostics() {
    const available = (ok) => I18n.text(ok ? 'Disponible' : 'No disponible')
    return [
      ['Tomori', require('../../package.json').version],
      [
        I18n.text('Sistema operativo'),
        (process.platform === 'win32' ? 'Windows' : process.platform) + ' ' + process.arch,
      ],
      [I18n.text('Almacenamiento'), store.base ? 'Portable' : 'Local'],
      [I18n.text('Idioma'), I18n.language === 'en' ? 'English' : 'Español'],
      ['CBZ', available(typeof require('yazl').ZipFile === 'function')],
      ['CBR', available(fs.statSync(rar, { throwIfNoEntry: false })?.isFile())],
      ['WebP', available(sharp.format.webp.input.file)],
      ['JPEG', available(sharp.format.jpeg.input.file && sharp.format.jpeg.output.file)],
    ]
  }
  ipc.handle('translations', () => I18n.dictionaries)
  ipc.handle('information', () => diagnostics())
  ipc.handle('copyInfo', () =>
    clipboard.writeText(
      diagnostics()
        .map((row) => row.join(' · '))
        .join('\n'),
    ),
  )
  ipc.handle('projectLink', (_, id) => {
    if (links.has(id)) return shell.openExternal(links.get(id))
  })
}
