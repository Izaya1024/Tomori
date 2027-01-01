let preferences = Preferences.defaults
let config = preferences
const modal = $('preferences')
const fields = {}
let directory = ''
const panels = {}
for (const name of ['General', 'Tomos', 'Limpieza', 'Exportación', 'Almacenamiento']) {
  const section = el($('prefBody'), 'div')
  const tabButton = button($('prefNav'), name, () => showPanel(name))
  panels[name] = { section, tabButton }
  el(section, 'h2', name)
}
function showPanel(name) {
  for (const [key, { section, tabButton }] of Object.entries(panels)) {
    section.hidden = name !== key
    tabButton.classList.toggle('current', name === key)
  }
  $('prefBody').scrollTop = 0
}
function field(panel, key, label, options) {
  const parent = el(panels[panel].section, 'label')
  el(parent, 'span', label)
  const field = (fields[key] = el(parent, Array.isArray(options) ? 'select' : 'input'))
  if (Array.isArray(options)) {
    options.forEach(([value, name]) => field.add(new Option(name, value)))
  } else if (options) {
    Object.assign(field, options)
  } else field.type = 'checkbox'
  field.oninput = showValues
  return field
}
const general = {
  autoAnalyze: 'Analizar al abrir series',
  continueErrors: 'Continuar con la siguiente serie si falla una exportación',
  windowSize: 'Recordar tamaño de la ventana',
  position: 'Recordar posición de la ventana',
  lastFolder: 'Recordar la última carpeta de entrada',
  sidebar: 'Recordar el panel lateral',
  openOutput: 'Abrir la carpeta al terminar',
  notify: 'Notificar al terminar la exportación',
  confirmClose: 'Avisar al cerrar con cambios pendientes',
}
for (const [key, text] of Object.entries(general)) field('General', key, text)
el(
  panels.General.section,
  'small',
  'Se guarda solo la última sesión. Puedes retomarla o descartarla al iniciar Tomori.',
)
field('Tomos', 'mode', 'Agrupar por', [
  [0, 'Cantidad'],
  [3, 'Manual'],
  [1, 'Capítulos'],
  [2, 'Serie completa'],
])
field('Tomos', 'size', 'Capítulos por tomo', { type: 'number', min: 1, max: 9999 })
field('Tomos', 'first', 'Primer tomo', { type: 'number', min: 1, max: 9999 })
field('Tomos', 'template', 'Formato del nombre', [
  ...Preferences.formats.map((pattern) => [pattern, Preferences.title(pattern, 'Manga', 1, [])]),
  ['custom', 'Personalizado'],
])
field('Tomos', 'pattern', 'Plantilla', { type: 'text', maxLength: 120 })
const tokens = el(
  panels.Tomos.section,
  'small',
  'Usa {manga}, {numero}, {numero:02}, {inicio} y {fin}. El número es obligatorio.',
)
const example = el(panels.Tomos.section, 'p')
field('Tomos', 'gaps', 'Avisar si faltan capítulos')
field('Tomos', 'unassigned', 'Confirmar si hay capítulos sin asignar')
const clean = {
  credits: 'Detectar créditos automáticamente',
  memory: 'Usar y recordar decisiones de créditos',
  dedup: 'Quitar copias idénticas de portadas',
  replace: 'Sustituir portadas repetidas al importar',
  interiors: 'Buscar páginas interiores repetidas',
  trash: 'Guardar descartes en la papelera',
}
for (const [key, text] of Object.entries(clean)) field('Limpieza', key, text)
field('Limpieza', 'tolerance', 'Tolerancia para referencias manuales', {
  type: 'number',
  min: 0,
  max: 64,
})
const libraryInfo = el(panels.Limpieza.section, 'small')
const clearMemory = button(panels.Limpieza.section, 'Borrar decisiones guardadas', async () => {
  if (
    await ask(
      '¿Borrar las decisiones de créditos?',
      'Se eliminarán las referencias aprendidas cuando guardes los cambios.',
      'Borrar',
      true,
    )
  ) {
    clearMemory.dataset.reset = 'yes'
    libraryInfo.textContent = 'Se borrarán al guardar los cambios.'
  }
})
field('Exportación', 'alwaysReview', 'Mostrar la revisión también cuando no haya avisos')
field('Exportación', 'fullCheck', 'Verificación completa de integridad y JPEG')
el(
  panels.Exportación.section,
  'small',
  'La verificación básica comprueba la estructura y el orden de las páginas.',
)
field('Exportación', 'format', 'Formato', [
  ['CBZ', 'CBZ'],
  ['CBR', 'CBR'],
])
field('Exportación', 'quality', 'Calidad JPG', { type: 'range', min: 1, max: 100 })
const quality = el(fields.quality.parentElement, 'output')
el(panels.Exportación.section, 'small', 'Los JPG originales se copian sin recomprimir.')
field('Exportación', 'destination', 'Carpeta de destino', [
  ['ask', 'Preguntar al exportar'],
  ['last', 'Usar la última carpeta'],
  ['fixed', 'Carpeta fija'],
])
const chooseDirectory = button(panels.Exportación.section, 'Elegir carpeta', async () => {
  directory = (await api.destination()) || directory
  showValues()
})
field('Exportación', 'conflict', 'Si ya existe la carpeta', [
  ['ask', 'Preguntar'],
  ['copy', 'Crear copia numerada'],
  ['replace', 'Reemplazar con respaldo'],
])
field('Exportación', 'folders', 'Guardar también carpetas JPG')
el(
  panels.Exportación.section,
  'small',
  'El reemplazo conserva un respaldo de los tomos anteriores. Los archivos originales no se modifican.',
)

function showValues() {
  const custom = fields.template.value === 'custom'
  fields.pattern.parentElement.hidden = tokens.hidden = !custom
  const pattern = custom ? fields.pattern.value : fields.template.value
  example.textContent =
    'Ejemplo · ' +
    Preferences.title(pattern, 'Manga', fields.first.value, [{ n: 1 }, { n: fields.size.value }]) +
    '.' +
    fields.format.value.toLowerCase()
  quality.value = fields.quality.value
  chooseDirectory.hidden = fields.destination.value !== 'fixed'
  chooseDirectory.textContent = directory || 'Elegir carpeta'
  fields.size.parentElement.hidden = fields.mode.value !== '0'
  fields.first.parentElement.hidden = ['1', '2'].includes(fields.mode.value)
}
function fillPreferences(data) {
  for (const [key, input] of Object.entries(fields)) {
    if (input.type === 'checkbox') input.checked = data[key]
    else input.value = data[key] ?? ''
  }
  fields.template.value = Preferences.formats.includes(data.pattern) ? data.pattern : 'custom'
  directory = data.directory
  $('prefError').textContent = ''
  showValues()
}
$('gear').onclick = async () => {
  fillPreferences(preferences)
  refreshStorage()
  clearMemory.dataset.reset = ''
  showPanel('General')
  modal.showModal()
  const data = await api.initial()
  libraryInfo.textContent =
    data.references + ' referencias de crédito · ' + data.protected + ' huellas protegidas'
}
$('defaults').onclick = () => fillPreferences(Preferences.defaults)
$('cancelPref').onclick = $('closePref').onclick = () => modal.close()
$('savePref').onclick = async () => {
  try {
    const data = { directory }
    for (const [key, input] of Object.entries(fields)) {
      if (key === 'template') continue
      data[key] =
        input.type === 'checkbox'
          ? input.checked
          : typeof Preferences.defaults[key] === 'number'
            ? Number(input.value)
            : input.value
    }
    if (fields.template.value !== 'custom') data.pattern = fields.template.value
    const validated = Preferences.validate(data)
    if (modeChanged())
      return await manageData('switch', {
        preferences: validated,
        clear: !!clearMemory.dataset.reset,
      })
    preferences = await api.preferences(validated)
    if (clearMemory.dataset.reset) await api.clearLibrary()
    if (!series) applyDefaults(preferences)
    modal.close()
    if (activeStorage?.readOnly)
      return say('Solo lectura. Las preferencias se aplicarán hasta cerrar Tomori.')
    say(series ? 'Preferencias guardadas para las próximas series.' : 'Preferencias guardadas.')
  } catch (error) {
    $('prefError').textContent = readableError(error.message)
  }
}

function applyDefaults(values) {
  config = { ...values }
  restoreSettings([values.mode, String(values.size), String(values.first)])
  $('format').value = values.format
  $('limit').value = values.tolerance
  $('dedup').checked = values.dedup
  $('folders').checked = values.folders
  if (!series) sample()
}

$('resume').onclick = () => openSeries(true)
$('discard').onclick = async () => {
  if (
    !(await ask(
      '¿Descartar la última edición?',
      'Los archivos originales se conservan.',
      'Descartar',
      true,
    ))
  )
    return
  await api.discard()
  $('recent').hidden = true
}
for (const key of ['folders', 'limit']) $(key).onchange = () => saveSession()
$('collapse').addEventListener('click', () =>
  api.layout(document.querySelector('main').classList.contains('compact')),
)
api
  .initial()
  .then((data) => {
    preferences = data.prefs
    applyDefaults(preferences)
    if (preferences.sidebar && data.compact) document.querySelector('main').classList.add('compact')
    syncSidebar()
    if (data.session) {
      $('recent').hidden = false
      $('recentName').textContent = data.session
      $('recentName').title = data.session
    }
  })
  .catch((error) => say(readableError(error.message)))

const editors = [modal, manager, dialog, $('actions')]
const pendingEditors = new Set()
for (const panel of editors) {
  function pending() {
    if (panel.open) pendingEditors.add(panel)
    else pendingEditors.delete(panel)
    api.pending(pendingEditors.size > 0)
  }
  panel.addEventListener('input', pending)
  panel.addEventListener('close', pending)
  panel.addEventListener('click', (event) => {
    if (event.target.closest('#defaults,#remove,#keep,#import,#selection button:not(.previewTile)'))
      pending()
  })
}
