let candidates = []
let plan = { groups: [], trash: new Map() }
const manager = $('coverManager')
let workingBooks, tab, position, imports

function refreshPlan() {
  plan = coverPlan(books, candidates, skip, $('dedup').checked)
  $('manage').disabled = false
  const reviews = plan.groups.filter(
    (g) =>
      (!g.automatic || !g.identical) &&
      g.items.some((i) => g.book.decisions?.[i.file] === undefined),
  )
  $('dupSummary').textContent =
    plan.trash.size +
    I18n.text(' a papelera · ') +
    reviews.length +
    I18n.text(' grupos por revisar')
}
$('dedup').onchange = () => {
  if (series) draw()
}

function switchTab(name, index = 0) {
  tab = name
  position = index
  renderManager()
}
$('manage').onclick = () => {
  workingBooks = books.map((b) => ({
    ...b,
    decisions: { ...b.decisions },
    allowAll: [...(b.allowAll || [])],
  }))
  imports = {}
  $('coverStatus').textContent = ''
  manager.showModal()
  switchTab('byBook', Math.max(0, active))
}
for (const name of ['byBook', 'byCopy', 'byPage']) $(name).onclick = () => switchTab(name)
$('cancelCovers').onclick = () => manager.close()
$('applyCovers').onclick = async () => {
  if (
    Object.keys(imports).length &&
    !(await ask(
      I18n.text('¿Aplicar las portadas elegidas?'),
      I18n.text('Los tomos pendientes conservarán su portada actual.'),
      I18n.text('Aplicar'),
    ))
  )
    return
  manager.close()
  edit(() => {
    books = workingBooks
  })
}

function previewTile(parent, file) {
  const tile = button(parent, '', () => enlarge(file))
  tile.className = 'previewTile'
  tile.title = I18n.text('Ampliar')
  thumb(tile, file)
}

function checkbox(parent, text, checked, handler) {
  const label = el(parent, 'label')
  label.className = 'toggle'
  const input = el(label, 'input')
  input.type = 'checkbox'
  input.checked = checked
  input.onchange = () => {
    handler(input.checked)
    renderManager()
  }
  el(label, 'span', text)
  return input
}

function numberOf(book) {
  return (
    book.number ??
    Number(book.title.match(/^(?:(?:tomo|vol(?:umen)?\.?)\s*)?0*(\d+)(?:\s|$)/i)?.[1])
  )
}

$('import').onclick = async () => {
  const files = await api.importFolder()
  if (!files) return
  let assigned = 0
  imports = {}
  for (const [i, book] of workingBooks.entries()) {
    const number = numberOf(book)
    const options = files[number]
    if (!options) continue
    if (options.length === 1 && workingBooks.filter((b) => numberOf(b) === number).length === 1) {
      book.cover = options[0]
      assigned++
    } else imports[i] = options
  }
  const pending = Object.keys(imports)
  $('coverStatus').textContent =
    I18n.text('Asignadas: ') +
    assigned +
    ' · ' +
    pending.length +
    I18n.text(' por elegir. Se vinculan por el número del tomo.')
  switchTab('byBook', Number(pending[0] || 0))
}

function renderManager() {
  const view = coverPlan(workingBooks, candidates, skip, $('dedup').checked)
  const entries =
    tab === 'byBook' ? workingBooks : view.groups.filter((g) => g.covers === (tab === 'byCopy'))
  for (const name of ['byBook', 'byCopy', 'byPage'])
    $(name).classList.toggle('current', tab === name)
  const nav = $('choices')
  const panel = $('selection')
  const scroll = nav.scrollTop
  const detailScroll = panel.dataset.key === tab + position ? panel.scrollTop : 0
  panel.dataset.key = tab + position
  nav.replaceChildren()
  panel.replaceChildren()
  $('import').hidden = tab !== 'byBook'
  if (!entries.length) {
    el(
      panel,
      'p',
      tab === 'byBook'
        ? I18n.text('Crea un tomo para asignar portadas.')
        : I18n.text('No hay coincidencias dentro de los tomos.'),
    )
    return
  }
  position = Math.min(position, entries.length - 1)
  entries.forEach((entry, i) => {
    const book = entry.book || entry
    const item = button(nav, '', () => switchTab(tab, i))
    item.classList.toggle('chosen', position === i)
    const file =
      entry.items?.[0].file ||
      book.cover ||
      pages(book).find((f) => !skip.has(f) && !view.trash.has(f))
    if (file) thumb(item, file)
    const label = el(item, 'span', book.title)
    const description = entry.items
      ? entry.items.length +
        (entry.identical ? I18n.text(' copias idénticas') : I18n.text(' imágenes similares'))
      : imports[i]
        ? I18n.text('Elegir entre varias')
        : book.cover
          ? I18n.text('Personalizada')
          : I18n.text('Primera página')
    el(label, 'small', description)
  })
  nav.scrollTop = scroll
  nav.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' })
  if (tab === 'byBook') renderBook(panel, entries[position], view)
  else renderDuplicates(panel, entries[position])
  panel.scrollTop = detailScroll
}

function renderBook(panel, book, view) {
  const all = pages(book)
  const file = book.cover || all.find((f) => !skip.has(f) && !view.trash.has(f))
  const index = position
  function assign(value) {
    if (skip.has(value))
      return ($('coverStatus').textContent = I18n.text(
        'Recupera la imagen en la revisión de créditos.',
      ))
    book.cover = value
    delete imports[index]
    renderManager()
  }
  el(panel, 'h2', book.title)
  const body = el(panel, 'div')
  body.className = 'coverTools'
  if (file) previewTile(body, file)
  const tools = el(body, 'div')
  button(tools, I18n.text('Elegir archivo'), async () => {
    const image = await api.cover()
    if (image) assign(image)
  })
  if (all.length)
    button(tools, I18n.text('Elegir página'), () => previewChapter(book, book.chapters[0], assign))
  if (book.cover) button(tools, I18n.text('Usar primera página'), () => assign(undefined))
  body.ondragover = (e) => {
    e.preventDefault()
    body.classList.add('over')
  }
  body.ondragleave = () => body.classList.remove('over')
  body.ondrop = async (e) => {
    body.classList.remove('over')
    e.preventDefault()
    const image = e.dataTransfer.files[0]
    if (!image) return
    const path = api.filePath(image)
    try {
      await api.thumb(path)
      assign(path)
    } catch {
      $('coverStatus').textContent = I18n.text('Imagen no válida.')
    }
  }
  if (imports[index]) {
    el(panel, 'h3', I18n.text('Elige una portada'))
    for (const path of imports[index]) {
      const option = button(panel, path.split(/[\\/]/).pop(), () => assign(path))
      thumb(option, path)
    }
  }
  if (book.cover && !all.includes(book.cover)) {
    checkbox(
      panel,
      I18n.text('Sustituir todas las copias idénticas de portadas repetidas'),
      book.replace !== false,
      (value) => {
        book.replace = value
        for (const group of view.groups.filter((g) => g.book === book && g.covers)) {
          for (const page of group.items) delete book.decisions[page.file]
          book.allowAll = book.allowAll.filter((hash) => hash !== group.best.hash)
        }
      },
    )
  }
  el(
    panel,
    'small',
    I18n.text(
      'Arrastra una imagen aquí o importa una carpeta con archivos como 01.jpg, Tomo 2.png o Vol. 3.webp.',
    ),
  )
}

function renderDuplicates(panel, group) {
  const { book, items, best, discarded, covers } = group
  const checked = new Set(discarded.map((item) => item.file))
  el(panel, 'h2', book.title + ' · ' + discarded.length + I18n.text(' a papelera'))
  el(
    panel,
    'small',
    group.automatic && !group.identical
      ? I18n.text('Se quitan solo copias exactas. Compara las variantes antes de descartarlas.')
      : group.automatic
        ? I18n.text('Se quitan las copias idénticas. Puedes cambiar la selección.')
        : I18n.text(
            'Se conservan por defecto. Compara las imágenes antes de marcar las que quieras quitar.',
          ),
  )
  function decide(predicate) {
    for (const item of items)
      book.decisions[item.file] = item.file !== book.cover && predicate(item)
    book.allowAll = book.allowAll.filter((hash) => hash !== best.hash)
    if (items.every((i) => book.decisions[i.file])) book.allowAll.push(best.hash)
  }
  const tools = el(panel, 'div')
  tools.className = 'bulk'
  button(tools, I18n.text('Mantener todas'), () => {
    decide(() => false)
    renderManager()
  })
  if (covers)
    button(tools, I18n.text('Enviar todas a papelera'), () => {
      decide(() => true)
      renderManager()
    })
  const grid = el(panel, 'div')
  grid.className = 'copies'
  for (const item of items) {
    const tile = el(grid, 'div')
    previewTile(tile, item.file)
    el(tile, 'strong', I18n.text('Cap. ') + item.chapter + I18n.text(' · Pág. ') + (item.index + 1))
    el(
      tile,
      'small',
      item.width +
        ' × ' +
        item.height +
        (item === best && !group.identical ? I18n.text(' · Mayor resolución') : ''),
    )
    checkbox(
      tile,
      item.file === book.cover ? I18n.text('Portada elegida') : I18n.text('Enviar a papelera'),
      checked.has(item.file),
      (value) => decide((i) => (i === item ? value : checked.has(i.file))),
    ).disabled = item.file === book.cover
    button(tile, I18n.text('Conservar esta'), () => {
      decide((i) => i !== item)
      renderManager()
    })
    if (covers && (!book.cover || pages(book).includes(book.cover))) {
      button(tile, I18n.text('Usar de portada'), () => {
        book.cover = item.file
        decide((i) => i !== item)
        renderManager()
      })
    }
  }
}
