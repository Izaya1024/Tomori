const bookCount = (count) => (count === 1 ? '1 tomo' : count + ' tomos')
const chosenJobs = () => jobs.filter((j) => j.checked)
function showCollection() {
  if (!jobs.length) return
  renderRows()
  if (!collection.open) collection.showModal()
}
function updateTotals() {
  const selectedJobs = chosenJobs()
  $('selectAll').checked = selectedJobs.length === jobs.length
  $('selectAll').indeterminate = selectedJobs.length > 0 && selectedJobs.length < jobs.length
  $('totals').textContent =
    selectedJobs.length +
    ' de ' +
    jobs.length +
    ' series · ' +
    bookCount(selectedJobs.reduce((n, j) => n + j.books.length, 0))
  $('runBatch').disabled = !selectedJobs.length || selectedJobs.some((j) => j.waiting)
  $('destinationLabel').textContent =
    outputRoot ||
    (preferences.destination === 'fixed'
      ? preferences.directory
      : preferences.destination === 'last'
        ? 'Último destino'
        : 'Elegir destino al exportar')
}

async function removeJob(j) {
  if (
    !(await ask(
      '¿Quitar ' + j.series.name + ' de la sesión?',
      'Se perderá la edición de esta serie. Los originales se conservan.',
      'Quitar',
      true,
    ))
  )
    return
  jobs.splice(jobs.indexOf(j), 1)
  if (!jobs.length) {
    api
      .discard()
      .then(() => location.reload())
      .catch((error) => notifyProblem(error.message))
    return
  }
  if (focused === j) {
    const next = jobs.find((item) => !item.waiting && !item.error)
    if (next) activate(next)
    else {
      focused = series = null
      $('workspace').hidden = $('hero').hidden = true
      $('intro').replaceChildren()
      $('export').disabled =
        $('manage').disabled =
        $('check').disabled =
        $('detect').disabled =
          true
    }
  }
  saveSession()
  refreshCollection()
}

function renderRows() {
  $('closeSeries').disabled = !focused || focused.waiting
  const list = $('seriesRows')
  const scroll = list.scrollTop
  list.replaceChildren()
  for (const j of jobs) {
    const row = el(list, 'div')
    row.className = 'seriesRow' + (focused === j ? ' active' : '')
    const box = el(row, 'input')
    box.type = 'checkbox'
    box.checked = j.checked
    box.setAttribute('aria-label', j.series.name)
    box.onchange = () => {
      j.checked = box.checked
      updateTotals()
      saveSession()
    }
    thumb(row, j.books[0]?.cover || j.series.chapters[0].pages[0])
    const info = el(row, 'div')
    el(info, 'strong', j.series.name).title = j.series.dir
    el(
      info,
      'small',
      j.series.chapters.length +
        ' capítulos · ' +
        bookCount(j.books.length) +
        ' · ' +
        j.config.format,
    )
    const pending = j.groups.filter((g) => g.pending).length
    const status =
      j.error ||
      (j.waiting
        ? j === analyzing
          ? 'Analizando…'
          : 'En espera'
        : [
            Volumes.validate(j.books),
            !j.analyzed ? 'Sin analizar' : '',
            pending === 1 ? '1 grupo por revisar' : pending ? pending + ' grupos por revisar' : '',
            ...j.notes,
          ]
            .filter(Boolean)
            .join(' · '))
    if (status) el(info, 'em', status)
    button(row, 'Editar', () => activate(j)).disabled = !!(j.waiting || j.error)
    const actions = el(row, 'select')
    actions.setAttribute('aria-label', 'Acciones de ' + j.series.name)
    for (const text of ['•••', 'Abrir carpeta', j.analyzed ? 'Reanalizar' : 'Analizar', 'Quitar'])
      el(actions, 'option', text)
    actions.disabled = j === analyzing
    actions.options[2].disabled = j.waiting
    actions.onchange = async () => {
      const action = actions.selectedIndex
      actions.selectedIndex = 0
      if (action === 1)
        api
          .reveal(j.series.dir)
          .then((error) => {
            if (error) notifyProblem(error)
          })
          .catch((error) => notifyProblem(error.message))
      if (action === 3) return removeJob(j)
      if (
        action === 2 &&
        (!j.analyzed ||
          (await ask(
            '¿Reanalizar los créditos?',
            'Se reiniciará la revisión de ' + j.series.name + '.',
            'Reanalizar',
          )))
      ) {
        if (focused === j) focused = null
        j.error = null
        j.analyzed = false
        j.waiting = true
        saveSession()
        analyzeNext()
        renderRows()
      }
    }
  }
  list.scrollTop = scroll
  updateTotals()
}
$('selectAll').onchange = () => {
  for (const j of jobs) j.checked = $('selectAll').checked
  renderRows()
  saveSession()
}
$('changeRoot').onclick = async () => {
  outputRoot = (await api.destination()) || outputRoot
  updateTotals()
}
collection.oncancel = (e) => {
  if (!focused || focused.waiting) e.preventDefault()
}
$('closeSeries').onclick = () => {
  if (focused && !focused.waiting) collection.close()
}

function inspectJob(j) {
  const { trash, groups: copies } = coverPlan(j.books, j.candidates, j.skip, j.config.dedup)
  const empty = j.books
    .flatMap((b) => b.chapters)
    .find((c) => c.pages.every((f) => j.skip.has(f) || trash.has(f)))
  const error = Volumes.validate(j.books) || (empty && 'Capítulo vacío · ' + empty.n)

  const notes = [...j.notes]
  if (!j.analyzed) notes.push('Sin análisis automático')
  if (j.config.unassigned && Volumes.free(j.series.chapters, j.books).length)
    notes.push('Se omitirán capítulos sin asignar')
  if (j.groups.some((g) => g.pending)) notes.push('Se conservarán los créditos pendientes')
  if (
    copies.some(
      (g) =>
        (!g.automatic || !g.identical) &&
        g.items.some((i) => g.book.decisions?.[i.file] === undefined),
    )
  )
    notes.push('Hay duplicados por revisar')
  return { j, trash: [...trash], notes, error }
}
