const I18n = require('../shared/i18n')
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
      message: I18n.text('No se puede escribir en la carpeta portable.'),
      detail: I18n.text(
        'El modo local usará los datos de este equipo esta vez. En solo lectura los cambios de la sesión no se guardarán.',
      ),
      buttons: [I18n.text('Local por esta vez'), I18n.text('Solo lectura'), I18n.text('Salir')],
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
    if (working || !canChange())
      throw Error(I18n.text('Termina la operación actual antes de continuar.'))
    if (store.readOnly && action !== 'backup')
      throw Error(I18n.text('El almacenamiento es de solo lectura.'))
    working = true
    try {
      if (action === 'backup') {
        const { filePath } = await dialog.showSaveDialog(win, {
          defaultPath:
            I18n.text('Tomori-respaldo-') + new Date().toISOString().slice(0, 10) + '.zip',
          filters: [{ name: I18n.text('Respaldo de Tomori'), extensions: ['zip'] }],
        })
        if (!filePath) return
        if (
          !filePath.toLowerCase().endsWith('.zip') ||
          /^auto-\d{13}-/i.test(path.basename(filePath))
        )
          throw Error(I18n.text('Elige un nombre de respaldo personal con extensión .zip.'))
        saveLayout()
        await saveBackup(store, version, filePath)
        return I18n.text('Respaldo guardado en ') + filePath
      }
      if (action === 'restore') {
        const { filePaths } = await dialog.showOpenDialog(win, {
          properties: ['openFile'],
          filters: [{ name: I18n.text('Respaldo de Tomori'), extensions: ['zip'] }],
        })
        if (!filePaths.length) return
        let backup
        try {
          backup = await loadBackup(filePaths[0], loc.home)
        } catch (error) {
          throw Error(I18n.text('El respaldo no es válido o es incompatible. ') + error.message, {
            cause: error,
          })
        }
        const { meta, data } = backup
        const count = data.sesion?.items?.length ?? Number(!!data.sesion)
        const details = [
          'Tomori ' + meta.version + ' · ' + new Date(meta.date).toLocaleString(I18n.locale),
          count +
            ' series · ' +
            Object.keys(data['credits-v1'] || {}).length +
            I18n.text(' decisiones de limpieza'),
          '',
          I18n.text('Se respaldarán los datos actuales antes de reemplazarlos.'),
        ].join('\n')
        if (
          !ask(I18n.text('¿Restaurar respaldo?'), details, [
            I18n.text('Cancelar'),
            I18n.text('Restaurar y reiniciar'),
          ])
        )
          return
        saveLayout()
        await automatic(store, version)
        replace(store.dir, data, store.base)
        restart()
      } else if (action === 'switch' && !failed) {
        const next = store.base ? 'local' : 'portable'
        const { existing, store: target } = destination(loc, !store.base)
        const choice = ask(
          I18n.text('¿Activar el almacenamiento ') + next + '?',
          target.dir +
            '\n\n' +
            (existing
              ? I18n.text(
                  'Ya hay datos en el destino. Puedes usarlos o sustituirlos por los actuales.',
                )
              : I18n.text('Se copiarán tus ajustes, sesiones y decisiones de limpieza.')) +
            I18n.text('\nSe creará un respaldo y Tomori se reiniciará.'),
          existing
            ? [
                I18n.text('Cancelar'),
                I18n.text('Usar los existentes'),
                I18n.text('Trasladar los actuales'),
              ]
            : [I18n.text('Cancelar'), I18n.text('Activar y reiniciar')],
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
