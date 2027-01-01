const { app, dialog, shell } = require('electron')
const path = require('node:path')
const Preferences = require('../shared/preferences')
const fs = require('node:fs')
const { storage } = require('../services/storage')
const { locations, destination, migrate } = require('../services/storage-mode')
const { probe, replace } = require('../services/profile')
const { automatic, saveBackup, loadBackup } = require('../services/backup')

function prepareProfile() {
  const home = app.isPackaged ? path.dirname(process.execPath) : app.getAppPath()
  const loc = locations(home, app.getPath('userData'))
  const portable = fs.existsSync(loc.marker)
  let failed = false
  if (portable) {
    try {
      probe(loc.portable)
      const cache = path.join(loc.portable, 'Electron')
      probe(cache)
      app.setPath('sessionData', cache)
      app.setPath('crashDumps', cache)
    } catch {
      failed = true
      app.setPath('sessionData', fs.mkdtempSync(path.join(app.getPath('temp'), 'Tomori-')))
    }
  }
  return { loc, portable, failed }
}

function openProfile({ loc, portable, failed }) {
  if (!portable) return storage(loc.local)
  if (failed) {
    const choice = dialog.showMessageBoxSync({
      message: 'No se puede escribir en la carpeta portable.',
      detail:
        'El modo local usará los datos de este equipo esta vez. En solo lectura los cambios de la sesión no se guardarán.',
      buttons: ['Local por esta vez', 'Solo lectura', 'Salir'],
      cancelId: 2,
      defaultId: 1,
    })
    if (choice === 2) return null
    if (choice === 0) return storage(loc.local)
  }
  return storage(loc.portable, { base: loc.home, readOnly: failed })
}

function registerData(ipc, win, profile, store, canChange, saveLayout) {
  const { loc, failed } = profile
  const version = app.getVersion()
  let working = false
  let restarting = false
  const info = {
    dir: store.dir,
    portable: !!store.base,
    temporary: failed && !store.readOnly,
    readOnly: store.readOnly,
  }
  const ask = (message, detail, buttons) =>
    dialog.showMessageBoxSync(win, { message, detail, buttons, defaultId: 0, cancelId: 0 })
  function restart() {
    restarting = true
    app.relaunch()
    app.exit(0)
  }
  ipc.handle('storageInfo', () => info)
  ipc.handle('openData', () => shell.openPath(store.dir))
  ipc.handle('manageData', async (_, action, changes) => {
    if (working || !canChange()) throw Error('Termina la operación actual antes de continuar.')
    if (store.readOnly && action !== 'backup') throw Error('El almacenamiento es de solo lectura.')
    working = true
    try {
      if (action === 'backup') {
        const { filePath } = await dialog.showSaveDialog(win, {
          defaultPath: 'Tomori-respaldo-' + new Date().toISOString().slice(0, 10) + '.zip',
          filters: [{ name: 'Respaldo de Tomori', extensions: ['zip'] }],
        })
        if (!filePath) return
        if (
          !filePath.toLowerCase().endsWith('.zip') ||
          /^auto-\d{13}-/i.test(path.basename(filePath))
        )
          throw Error('Elige un nombre de respaldo personal con extensión .zip.')
        saveLayout()
        await saveBackup(store, version, filePath)
        return 'Respaldo guardado en ' + filePath
      }
      if (action === 'restore') {
        const { filePaths } = await dialog.showOpenDialog(win, {
          properties: ['openFile'],
          filters: [{ name: 'Respaldo de Tomori', extensions: ['zip'] }],
        })
        if (!filePaths.length) return
        let backup
        try {
          backup = await loadBackup(filePaths[0], loc.home)
        } catch (error) {
          throw Error('El respaldo no es válido o es incompatible. ' + error.message, {
            cause: error,
          })
        }
        const { meta, data } = backup
        const count = data.sesion?.items?.length ?? Number(!!data.sesion)
        const details = [
          'Tomori ' + meta.version + ' · ' + new Date(meta.date).toLocaleString('es-CL'),
          count +
            ' series · ' +
            Object.keys(data['credits-v1'] || {}).length +
            ' decisiones de limpieza',
          '',
          'Se respaldarán los datos actuales antes de reemplazarlos.',
        ].join('\n')
        if (!ask('¿Restaurar respaldo?', details, ['Cancelar', 'Restaurar y reiniciar'])) return
        saveLayout()
        await automatic(store, version)
        replace(store.dir, data, store.base)
        restart()
      } else if (action === 'switch' && !failed) {
        const next = store.base ? 'local' : 'portable'
        const { existing, store: target } = destination(loc, !store.base)
        const choice = ask(
          '¿Activar el almacenamiento ' + next + '?',
          target.dir +
            '\n\n' +
            (existing
              ? 'Ya hay datos en el destino. Puedes usarlos o sustituirlos por los actuales.'
              : 'Se copiarán tus ajustes, sesiones y decisiones de limpieza.') +
            '\nSe creará un respaldo y Tomori se reiniciará.',
          existing
            ? ['Cancelar', 'Usar los existentes', 'Trasladar los actuales']
            : ['Cancelar', 'Activar y reiniciar'],
        )
        if (!choice) return
        saveLayout()
        const updates = {
          preferencias: Preferences.validate(changes.preferences),
        }
        if (changes.clear) updates['credits-v1'] = {}
        await migrate(loc, store, version, existing && choice === 1, updates)
        restart()
      }
    } finally {
      working = false
    }
  })
  return () => working || restarting
}
module.exports = { prepareProfile, openProfile, registerData }
