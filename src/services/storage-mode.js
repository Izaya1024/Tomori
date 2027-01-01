const I18n = require('../shared/i18n')
const path = require('node:path')
const fs = require('node:fs')
const { keys, probe, atomic, replace } = require('./profile')
const { storage } = require('./storage')
const { automatic } = require('./backup')

function locations(home, local) {
  const portable = path.join(home, 'Datos')
  const marker = path.join(home, 'portable.ini')
  if (path.resolve(local).toLowerCase() === portable.toLowerCase())
    throw Error(I18n.text('Las dos ubicaciones de datos deben ser distintas.'))
  return { home, local, portable, marker }
}

function destination(loc, portable) {
  probe(loc.home)
  const dir = portable ? loc.portable : loc.local
  probe(dir)
  const store = storage(dir, { base: portable ? loc.home : null })
  return { store, existing: keys.some((k) => fs.existsSync(path.join(dir, k + '.json'))) }
}

async function migrate(loc, source, version, useExisting = false, changes = {}) {
  if (source.readOnly) throw Error(I18n.text('El almacenamiento es de solo lectura.'))
  const portable = !source.base
  const { store, existing } = destination(loc, portable)
  if (useExisting && !existing) throw Error(I18n.text('No se encontraron los datos seleccionados.'))
  const data = source.snapshot()
  await automatic(source, version)
  if (useExisting) store.snapshot()
  else {
    if (existing) await automatic(store, version)
    replace(store.dir, { ...data, ...changes }, store.base)
  }
  // El indicador cambia solo cuando el destino está completo.
  if (portable) atomic(loc.marker, '[Tomori]\nportable=1\n')
  else fs.unlinkSync(loc.marker)
}
module.exports = { locations, destination, migrate }
