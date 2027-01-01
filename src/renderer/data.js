const dataPanel = panels.Almacenamiento.section
const locationLabel = el(dataPanel, 'label')
el(locationLabel, 'span', 'Guardar los datos')
const storageChoice = el(locationLabel, 'select')
storageChoice.id = 'storageChoice'
storageChoice.add(new Option('En este equipo', 'local'))
storageChoice.add(new Option('Junto a Tomori', 'portable'))
const modeNote = el(dataPanel, 'small')
const locationText = el(dataPanel, 'p')
locationText.className = 'dataPath'
button(dataPanel, 'Abrir carpeta de datos', async () => {
  try {
    const error = await api.openData()
    if (error) notifyProblem(error)
  } catch (error) {
    notifyProblem(error.message)
  }
})
el(dataPanel, 'h3', 'Respaldos')
el(
  dataPanel,
  'small',
  'Incluyen preferencias, sesiones, rutas y decisiones de limpieza. No incluyen imágenes ni tomos. Tomori conserva los tres últimos respaldos automáticos en cada ubicación.',
)
const backupTools = el(dataPanel, 'div')
backupTools.className = 'backupTools'
button(backupTools, 'Crear respaldo', () => manageData('backup'))
const restoreButton = button(backupTools, 'Restaurar respaldo', () => manageData('restore'))
const backupStatus = el(dataPanel, 'small')
backupStatus.setAttribute('role', 'status')
let activeStorage
function modeChanged() {
  return (
    activeStorage &&
    !storageChoice.disabled &&
    (storageChoice.value === 'portable') !== activeStorage.portable
  )
}
function displayStorage() {
  if (!activeStorage) return
  modeNote.textContent = activeStorage.readOnly
    ? 'Solo lectura. Los cambios se perderán al cerrar.'
    : activeStorage.temporary
      ? 'Modo local temporal. El próximo inicio volverá a intentar el modo portable.'
      : modeChanged()
        ? 'Guarda los cambios para elegir qué datos usar y reiniciar Tomori.'
        : activeStorage.portable
          ? 'Modo portable. Conserva Datos y portable.ini al actualizar.'
          : 'Modo local. Cada usuario de Windows conserva sus propios datos.'
}
storageChoice.onchange = displayStorage
async function refreshStorage() {
  storageChoice.disabled = true
  activeStorage = await api.storageInfo()
  storageChoice.value = activeStorage.portable ? 'portable' : 'local'
  storageChoice.disabled = activeStorage.readOnly || activeStorage.temporary
  restoreButton.disabled = activeStorage.readOnly
  locationText.textContent = 'Ubicación actual · ' + activeStorage.dir
  backupStatus.textContent = ''
  displayStorage()
}
async function manageData(action, changes) {
  if (exporting || analyzing)
    return notifyProblem('Espera a que termine el análisis o la exportación.')
  modal.inert = true
  try {
    backupStatus.textContent = ''
    if (jobs.length) await saveSession()
    const message = await api.manageData(action, changes)
    if (message) backupStatus.textContent = message
  } catch (error) {
    $('prefError').textContent = readableError(error.message)
  } finally {
    modal.inert = false
  }
}
api.storageInfo().then((info) => {
  if (info.readOnly || info.temporary) {
    const badge = el(
      document.querySelector('footer'),
      'small',
      info.readOnly ? 'Solo lectura' : 'Local temporal',
    )
    badge.className = 'storageBadge'
    $('status').before(badge)
  }
})
