// Solo se registran textos de la interfaz inicial, antes de cargar nombres o rutas del usuario.
const labels = []
function registerLabels() {
  const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const source = node.data
    if (source.trim() && !node.parentElement.closest('#shelf,script'))
      labels.push(() => {
        node.data = I18n.text(source)
      })
  }
  for (const attr of ['title', 'alt', 'aria-label']) {
    for (const node of document.querySelectorAll('[' + attr + ']')) {
      const source = node.getAttribute(attr)
      labels.push(() => node.setAttribute(attr, I18n.text(source)))
    }
  }
}

function outputPattern(value) {
  return Preferences.formats.includes(value) ? I18n.pattern(value, preferences) : value
}
function localizeBook(book, settings, name) {
  if (book.renamed) return
  if (book.number)
    book.title = Preferences.title(
      outputPattern(settings.pattern),
      name,
      book.number,
      book.chapters,
    )
  else if (settings.mode !== 2 && /^(Capítulo|Chapter) \d/.test(book.title)) {
    book.title = book.title.replace(
      /^(Capítulo|Chapter) /,
      I18n.names(preferences) === 'en' ? 'Chapter ' : 'Capítulo ',
    )
  }
}
function applyLanguage() {
  I18n.use(preferences.language)
  document.documentElement.lang = I18n.language
  labels.forEach((render) => render())
  for (const j of jobs) {
    for (const book of j.books) localizeBook(book, j.config, j.series.name)
  }
  if (!focused) {
    $('summary').textContent = I18n.text(
      !preferences.credits
        ? 'Detección automática desactivada'
        : preferences.autoAnalyze
          ? 'Análisis automático al abrir una serie.'
          : 'Sin análisis automático',
    )
  }
  if (focused) {
    renderIntro(focused)
    draw()
  }
  refreshCollection()
  const badge = document.querySelector('.storageBadge')
  if (badge && activeStorage)
    badge.textContent = I18n.text(activeStorage.readOnly ? 'Solo lectura' : 'Local temporal')
}

const topics = [
  [
    'Primeros pasos',
    'Abre una o varias series, revisa el orden de los capítulos, elige portadas y pulsa Exportar. Los archivos originales se conservan.',
  ],
  [
    'Carpetas de Mihon',
    'Cada serie debe tener una carpeta por capítulo con páginas numeradas. Tomori convierte WebP y otros formatos a JPG y omite XML y .nomedia.',
  ],
  [
    'Organizar capítulos',
    'Agrupa por cantidad o usa el modo manual. Arrastra capítulos a otro tomo o ajusta Desde y Hasta. Haz doble clic en un capítulo para ver las páginas.',
  ],
  [
    'Limpieza de créditos',
    'El análisis automático compara imágenes entre capítulos. Las coincidencias fiables se apartan al exportar. Los grupos dudosos se conservan hasta que decidas. Las referencias propias son opcionales y la tolerancia solo afecta a esa búsqueda.',
    'Mantener en el manga incluye las páginas. Enviar a papelera las excluye y guarda una copia si la papelera está activa. Puedes recordar decisiones en Limpieza.',
  ],
  [
    'Elegir portadas',
    'Arrastra una imagen al tomo, elige una página o importa una carpeta con portadas numeradas. La portada se guarda como 0000.jpg en el primer capítulo.',
  ],
  [
    'Duplicados',
    'Revisa las copias por tomo en Gestionar portadas. Las variantes similares se conservan por defecto. La portada importada tiene prioridad.',
  ],
  [
    'CBZ y CBR',
    'CBZ utiliza ZIP y funciona directamente. CBR utiliza RAR y requiere WinRAR. Ambos conservan una carpeta por capítulo.',
  ],
  [
    'Exportar varias series',
    'En Series, marca los mangas y elige Exportar selección. Cada serie conserva su formato. Puedes reintentar los tomos pendientes desde el resumen.',
  ],
  [
    'Almacenamiento y respaldos',
    'El modo local guarda los datos en el equipo. En modo portable conserva Datos y portable.ini al actualizar. Los respaldos incluyen rutas y decisiones, pero no imágenes.',
  ],
  [
    'Solución de problemas',
    'Si faltan páginas, comprueba la numeración original. Si cambiaste una carpeta, vuelve a localizarla al continuar. Si falta espacio, elige otro destino.',
  ],
]
const shortcuts = [
  [
    'General',
    ['Ctrl + O', 'Abrir carpetas'],
    ['Ctrl + (Mayús +) Tab', 'Serie siguiente o anterior'],
    ['Ctrl + E', 'Exportar serie'],
    ['Ctrl + Mayús + E', 'Series abiertas'],
    ['Ctrl + ,', 'Preferencias'],
    ['Ctrl + B', 'Panel lateral'],
    ['F1', 'Ayuda'],
    ['Esc', 'Cerrar o cancelar selección'],
  ],
  [
    'Editor de tomos',
    ['Ctrl + Z', 'Deshacer'],
    ['Ctrl + N', 'Añadir tomo'],
    ['↑ / ↓', 'Tomo anterior o siguiente'],
    ['F2', 'Renombrar tomo'],
    ['Ctrl + A', 'Seleccionar todos los capítulos del panel'],
    ['Ctrl / Mayús + clic', 'Seleccionar varios o un intervalo'],
    ['Enter', 'Previsualizar capítulo'],
  ],
  [
    'Visor',
    ['← / →', 'Página anterior o siguiente'],
    ['Inicio / Fin', 'Primera o última página'],
    ['Ctrl + ← / →', 'Capítulo anterior o siguiente'],
  ],
  [
    'Revisión de créditos',
    ['← / →', 'Mantener o enviar a papelera'],
    ['Ctrl + Z', 'Deshacer'],
    ['Enter', 'Guardar decisiones'],
  ],
]
function sectionDetails(parent, name) {
  const block = el(parent, 'details')
  el(block, 'summary', I18n.text(name))
  return block
}
function infoRow(parent, left, right) {
  const row = el(parent, 'div')
  row.className = 'infoRow'
  el(row, 'span', left)
  el(row, 'strong', right)
}
function linkButton(parent, key, label) {
  button(parent, I18n.text(label) + ' ↗', () =>
    api.projectLink(key).catch((err) => notifyProblem(err.message)),
  ).className = 'infoLink'
}
async function renderInfo(name) {
  const section = panels[name].section
  section.replaceChildren()
  section.classList.add('helpPanel')
  const info = await api.information()
  section.replaceChildren()
  if (name === 'Acerca de') {
    const brand = el(section, 'div')
    brand.className = 'aboutBrand'
    const image = el(brand, 'img')
    image.src = '../../assets/icons/tomori.svg'
    image.alt = 'Tomori'
    el(brand, 'strong', info[0][1] + ' · ' + I18n.text('Desarrollado por Izaya1024'))
    el(brand, 'p', I18n.text('Prepara tus mangas para la lectura.'))
    linkButton(section, 'repo', 'Repositorio en GitHub')
    linkButton(section, 'issues', 'Informar de un problema')
    const changes = sectionDetails(section, 'Historial de cambios')
    for (const [version, description] of [
      ['1.0.1', 'Numeración automática, limpieza de tomos vacíos y revisión de créditos.'],
      ['1.0.0', 'Identidad visual, almacenamiento portable, respaldos, ayuda e idiomas.'],
      ['0.9.0', 'Revisión y verificación de tomos, cancelación segura e informes opcionales.'],
      ['0.8.0', 'Gestión y exportación de varias series.'],
      ['0.7.0', 'Preferencias y recuperación de la última sesión.'],
      ['0.5 – 0.6', 'Edición de tomos, portadas y detección de duplicados.'],
    ])
      el(changes, 'p', I18n.text(version) + ' · ' + I18n.text(description))
    const licenses = sectionDetails(section, 'Licencias y atribuciones')
    el(licenses, 'p', 'Tomori · MIT · © 2026–2027 Izaya1024')
    for (const [id, label] of [
      ['electron', 'Electron · MIT'],
      ['sharp', 'Sharp · Apache 2.0'],
      ['yazl', 'yazl · MIT'],
      ['yauzl', 'yauzl · MIT'],
      ['nunito', 'Nunito · SIL OFL 1.1'],
    ])
      linkButton(licenses, id, label)
    el(
      section,
      'small',
      I18n.text(
        'Todo el procesamiento se realiza en tu equipo. Solo se abre el navegador al elegir un enlace externo.',
      ),
    )
    return
  }
  el(section, 'h2', I18n.text(name))
  const keys = sectionDetails(section, 'Atajos de teclado')
  for (const [title, ...rows] of shortcuts) {
    el(keys, 'h3', I18n.text(title))
    for (const [combo, action] of rows)
      infoRow(
        keys,
        I18n.text(action),
        combo.replace(/Mayús|clic|Inicio|Fin/g, (s) => I18n.text(s)),
      )
  }
  for (const [title, ...paragraphs] of topics) {
    const block = sectionDetails(section, title)
    for (const text of paragraphs) el(block, 'p', I18n.text(text))
  }
  const system = sectionDetails(section, 'Información del sistema')
  for (const [key, value] of info) infoRow(system, key, value)
  if (info.some(([key, value]) => key === 'CBR' && value === I18n.text('No disponible')))
    el(
      system,
      'p',
      I18n.text('Para crear CBR instala WinRAR en Archivos de programa o utiliza CBZ.'),
    )
  const copy = button(system, I18n.text('Copiar información técnica'), async () => {
    try {
      await api.copyInfo()
      copy.textContent = I18n.text('Información copiada')
    } catch (error) {
      notifyProblem(error.message)
    }
  })
}

window.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.altKey || document.body.inert) return
  const key = e.key.toLowerCase()
  if (key === 'f1' && !document.querySelector('dialog[open]:not(#preferences)')) {
    e.preventDefault()
    if (!modal.open) $('gear').click()
    showPanel('Ayuda')
    return
  }
  if (
    document.querySelector('dialog[open]') ||
    e.target.matches('input,textarea,[contenteditable=true]')
  )
    return
  if (e.ctrlKey && key === ',') $('gear').click()
  else if (e.ctrlKey && key === 'b') $('collapse').click()
  else if (!series) return
  else if (
    (key === 'arrowup' || key === 'arrowdown') &&
    !e.ctrlKey &&
    !e.shiftKey &&
    !e.metaKey &&
    !dragging &&
    !e.target.closest('select,[contenteditable]')
  )
    navigateVolume(key === 'arrowup' ? -1 : 1)
  else if (key === 'f2' && active >= 0) actions()
  else if (e.ctrlKey && key === 'n') edit(() => addBook())
  else if ((e.ctrlKey && key === 'a') || key === 'escape') {
    selected = new Set(key === 'escape' ? [] : books[active]?.chapters || free())
    draw()
  } else return
  e.preventDefault()
})
for (const [id, label] of Object.entries({
  gear: 'Preferencias (Ctrl + ,)',
  collapse: 'Panel lateral (Ctrl + B)',
  backSeries: 'Serie anterior (Ctrl + Mayús + Tab)',
  nextSeries: 'Serie siguiente (Ctrl + Tab)',
  rollback: 'Deshacer (Ctrl + Z)',
  add: 'Añadir tomo (Ctrl + N)',
  seriesList: 'Series abiertas (Ctrl + Mayús + E)',
}))
  $(id).title = label
registerLabels()
const rendererReady = api
  .translations()
  .then((data) => {
    I18n.install(data)
    return initializePreferences()
  })
  .then(markStorage)
rendererReady.catch((err) => say(readableError(err.message)))
