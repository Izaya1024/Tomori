const jobs = []
const collection = $('collection')
let focused, analyzing, outputRoot, preferred
let exporting = false

function controlsConfig() {
  return Preferences.validate({
    ...config,
    mode: mode(),
    size: +$('size').value,
    first: +$('first').value,
    format: $('format').value,
    dedup: $('dedup').checked,
    folders: $('folders').checked,
    tolerance: +$('limit').value,
  })
}

function saveSession() {
  if (focused) {
    Object.assign(focused, { books, groups, active, skip, candidates, history: [...historyEdits] })
    try {
      focused.config = controlsConfig()
    } catch (error) {
      say(readableError(error.message))
    }
  }
  if (!jobs.length) return
  const items = jobs.map((j) => ({
    name: j.series.name,
    dir: j.series.dir,
    active: j.active,
    preferences: j.config,
    checked: j.checked,
    books: j.books.map((b) => ({ ...b, chapters: b.chapters.map((c) => c.n) })),
    skip: [...j.skip],
    reviews: j.groups,
    analyzed: j.analyzed,
    pending: j.groups.filter((g) => g.pending).flatMap((g) => g.items.map((i) => i.file)),
  }))
  const index = Math.max(0, jobs.indexOf(focused || preferred))
  const name = items[index].name + (items.length > 1 ? ' · ' + items.length + ' series' : '')
  return api
    .saveSession({ name, index, items })
    .catch((error) =>
      say(I18n.text('No se pudo guardar la sesión. ') + readableError(error.message)),
    )
}

function prepare({ series: s, state }, defaults) {
  const cfg = Preferences.validate(state?.preferences || defaults)
  const byNumber = new Map(s.chapters.map((c) => [c.n, c]))
  const volumes = state
    ? state.books.map((b) => ({ ...b, chapters: b.chapters.map((c) => byNumber.get(c.n)) }))
    : Volumes.create(s.chapters, cfg.mode, cfg.size, cfg.first, s.name)
  if (!state)
    volumes.forEach((book, i) => {
      book.replace = cfg.replace
      if ([0, 3].includes(cfg.mode)) {
        book.number = cfg.first + i
        book.title = Preferences.title(cfg.pattern, s.name, book.number, book.chapters)
      }
    })
  for (const book of volumes) localizeBook(book, cfg, s.name)
  return {
    series: s,
    config: cfg,
    books: volumes,
    active: state?.active ?? 0,
    get notes() {
      return seriesNotes(s, cfg)
    },
    history: [],
    checked: state?.checked ?? true,
    groups: state?.reviews || [],
    skip: new Set(state?.skip),
    candidates: [],
    analyzed: state ? state.analyzed !== false : false,
    waiting: (state && state.analyzed !== false) || cfg.autoAnalyze,
  }
}
function seriesNotes(s, cfg) {
  const notes = []
  if (cfg.gaps)
    for (let i = 1; i < s.chapters.length; i++) {
      const start = parseInt(s.chapters[i - 1].n, 10) + 1
      const end = parseInt(s.chapters[i].n, 10) - 1
      if (start > end) continue
      const text =
        start === end
          ? I18n.text('Falta el capítulo ') + start
          : I18n.text('Faltan los capítulos ') + start + '–' + end
      notes.push({ text, gap: true })
    }
  for (const d of s.ignored) notes.push({ text: I18n.text('Carpeta omitida: ') + d })
  return notes
}

function activate(j) {
  if (!j || j.waiting || j.error) return
  collection.close()
  preferred = null
  focused = j
  ;({ series, books, active, groups, skip, candidates } = j)
  selected.clear()
  anchor = 0
  historyEdits.splice(0, historyEdits.length, ...j.history)
  applyDefaults(j.config)
  $('hero').hidden = true
  $('detect').disabled = false
  renderIntro(j)
  draw()
}
function renderIntro(j) {
  const intro = $('intro')
  intro.replaceChildren()
  const close = button(intro, I18n.text('Cerrar serie'), () => removeJob(j))
  close.className = 'closeCurrent'
  el(intro, 'h1', series.name)
  el(
    intro,
    'p',
    series.chapters.length +
      I18n.text(' capítulos　/　') +
      pages(series).length +
      I18n.text(' páginas'),
  )
  const warning = el(intro, 'div')
  warning.id = 'warning'
  warning.setAttribute('role', 'alert')
  showChapterWarnings(j, free())
}
function showChapterWarnings(j, unassigned) {
  const messages = j.notes.map((note) => note.text)
  if (j.config.unassigned && unassigned.length)
    messages.push(I18n.text('Sin asignar') + ' · ' + unassigned.map((c) => c.n).join(', '))
  const warning = $('warning')
  if (!warning) return
  const text = messages.join(' · ')
  if (warning.textContent !== text) warning.textContent = text
}

function refreshCollection() {
  $('switcher').hidden = !jobs.length
  $('seriesList').textContent = 'Series (' + jobs.length + ')'
  $('open').textContent = jobs.length ? I18n.text('＋ Añadir serie') : I18n.text('Abrir serie')
  $('nextSeries').hidden = $('backSeries').hidden = jobs.length < 2
  if (collection.open) renderRows()
}

async function analyzeNext() {
  if (analyzing || exporting) return
  const j =
    preferred?.waiting && jobs.includes(preferred) ? preferred : jobs.find((item) => item.waiting)
  if (!j) return
  analyzing = j
  refreshCollection()
  try {
    const result = await api.analyze(j.series.chapters, j.config)
    j.candidates = result.candidates
    if (!j.analyzed) {
      j.groups = result.credits
      j.skip = new Set(
        j.groups.filter((g) => g.separate).flatMap((g) => g.items.map((i) => i.file)),
      )
    }
    j.analyzed = true
  } catch (error) {
    j.error = readableError(error.message)
  }
  j.waiting = false
  analyzing = null
  $('queueNote').textContent = ''
  if (j === preferred && focused && !j.error && collection.open) {
    activate(j)
  } else if (!focused && !j.error) {
    const reopen = collection.open && jobs.length > 1
    activate(j)
    if (reopen) collection.showModal()
  }
  saveSession()
  refreshCollection()
  analyzeNext()
}

api.analysis((a, b) => {
  if (analyzing)
    $('queueNote').textContent =
      I18n.text('Analizando…') + ' ' + analyzing.series.name + ' · ' + a + ' / ' + b
})

async function openSeries(resume = false, paths, switchToNew = false) {
  try {
    const result = resume ? await api.resume() : await api.scan(paths)
    if (!result) return
    if (result.errors?.length) await notifyProblem(result.errors.join('\n'))
    if (!result.items.length)
      return result.errors?.length
        ? undefined
        : notifyProblem(I18n.text('No se encontraron series con carpetas de capítulos.'))
    if (
      !resume &&
      !jobs.length &&
      !$('recent').hidden &&
      !(await ask(
        I18n.text('¿Reemplazar la sesión guardada?'),
        I18n.text('Si abres otras carpetas perderás la edición anterior.'),
        I18n.text('Reemplazar'),
        true,
      ))
    )
      return
    const dirs = new Set(jobs.map((j) => j.series.dir.toLowerCase()))
    const fresh = []
    const defaults = jobs.length ? preferences : controlsConfig()
    for (const item of result.items) {
      const dir = item.series.dir.toLowerCase()
      if (dirs.has(dir)) continue
      dirs.add(dir)
      fresh.push(prepare(item, defaults))
    }
    if (!fresh.length) return say(I18n.text('Las series seleccionadas ya están abiertas.'))
    jobs.push(...fresh)
    $('recent').hidden = true
    if (switchToNew && fresh.length === 1) {
      preferred = fresh[0]
      if (!preferred.waiting) activate(preferred)
      else showCollection()
    } else {
      if (!focused) {
        preferred = jobs[result.index] || jobs[0]
        if (!preferred.waiting) activate(preferred)
      }
      if (jobs.length > 1 || !focused) showCollection()
    }
    saveSession()
    refreshCollection()
    analyzeNext()
  } catch (error) {
    notifyProblem(error.message)
  }
}

function cycle(step) {
  const ready = jobs.filter((j) => !j.waiting && !j.error)
  if (ready.length > 1)
    activate(ready[(ready.indexOf(focused) + step + ready.length) % ready.length])
}
$('backSeries').onclick = () => cycle(-1)
$('nextSeries').onclick = () => cycle(1)
$('start').onclick = $('open').onclick = $('moreSeries').onclick = () => openSeries()
$('seriesList').onclick = () => showCollection()

window.addEventListener('dragover', (e) => {
  if (e.dataTransfer.types.includes('Files')) e.preventDefault()
})
window.addEventListener('drop', (e) => {
  if (
    !e.dataTransfer.files.length ||
    Array.from(e.dataTransfer.files).every((f) => f.type.startsWith('image/'))
  )
    return
  e.preventDefault()
  if (document.body.inert || document.querySelector('dialog[open]:not(#collection)')) return
  openSeries(
    false,
    Array.from(e.dataTransfer.files, (f) => api.filePath(f)),
  )
})
window.addEventListener('keydown', (e) => {
  if (
    e.defaultPrevented ||
    e.target.matches('input,textarea,[contenteditable=true]') ||
    !e.ctrlKey ||
    document.body.inert ||
    document.querySelector('dialog[open]')
  )
    return
  const key = e.key.toLowerCase()
  if (!['o', 'tab', 'e'].includes(key)) return
  e.preventDefault()
  if (key === 'o') $('open').click()
  if (key === 'tab') cycle(e.shiftKey ? -1 : 1)
  if (key === 'e') (e.shiftKey ? $('seriesList') : $('export')).click()
})
