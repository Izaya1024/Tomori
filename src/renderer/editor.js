let active = 0
let selected = new Set()
let anchor = 0
let dragging = false
const historyEdits = []
const free = () => Volumes.free(series.chapters, books)
const mode = () => $('mode').selectedIndex
const summaryText = () =>
  series.chapters.length -
  free().length +
  I18n.text(' de ') +
  series.chapters.length +
  I18n.text(' capítulos asignados')
const removed = (file) => skip.has(file) || plan.trash.has(file)
const visiblePages = (book) => pages(book).filter((file) => !removed(file))
const button = (parent, text, handler) => {
  const node = el(parent, 'button', text)
  node.onclick = handler
  return node
}

function settings() {
  $('settings').hidden = mode() === 1 || mode() === 2
  $('size').parentElement.hidden = mode() === 3
  $('settings').querySelector('small').hidden = mode() === 3
}
function regroup() {
  books = Volumes.create(
    series.chapters,
    mode(),
    Number($('size').value),
    Number($('first').value),
    series.name,
  )
  books.forEach((book, index) => {
    book.replace = config.replace
    if ([0, 3].includes(mode())) book.number = Number($('first').value) + index
  })
  active = 0
  selected.clear()
}
let previous = [mode(), $('size').value, $('first').value]
function restoreSettings(values) {
  previous = values
  ;[$('mode').selectedIndex, $('size').value, $('first').value] = values
  settings()
}
for (const id of ['mode', 'size', 'first'])
  $(id).onchange = async () => {
    if (!['size', 'first'].every((key) => $(key).value && $(key).checkValidity())) {
      restoreSettings(previous)
      return say(I18n.text('Usa números enteros entre 1 y 9999.'))
    }
    if (
      series &&
      !(await ask(
        I18n.text('¿Reorganizar los tomos?'),
        I18n.text(
          'Se reemplazarán la distribución y las portadas elegidas. Puedes deshacer el cambio con Ctrl + Z.',
        ),
        I18n.text('Reorganizar'),
      ))
    )
      return restoreSettings(previous)
    if (series) snapshot()
    previous = [mode(), $('size').value, $('first').value]
    settings()
    if (!series) return sample()
    regroup()
    draw()
  }
$('format').onchange = () => {
  if (series) draw()
}
$('collapse').onclick = () => document.querySelector('main').classList.toggle('compact')

function snapshot() {
  historyEdits.push({
    active,
    previous,
    books: books.map((book) => ({ ...book, chapters: [...book.chapters] })),
  })
  if (historyEdits.length > 60) historyEdits.shift()
}
function edit(change) {
  snapshot()
  const old = historyEdits.at(-1).books
  change()
  for (const book of books) {
    if (
      book.cover &&
      old.some((b) => b.cover === book.cover && pages(b).includes(book.cover)) &&
      !pages(book).includes(book.cover)
    )
      delete book.cover
  }
  selected.clear()
  draw()
  $('list').querySelector('.chosen')?.scrollIntoView({ block: 'nearest' })
}
$('rollback').onclick = () => {
  const last = historyEdits.pop()
  if (!last) return
  books = last.books
  active = last.active
  restoreSettings(last.previous)
  selected.clear()
  draw()
}
document.addEventListener('keydown', (event) => {
  if (
    document.querySelector('dialog[open]') ||
    document.body.inert ||
    event.target.matches('input')
  )
    return
  if (event.ctrlKey && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    $('rollback').click()
  }
})

function addBook(chapters = [], index = books.length) {
  let n = Number($('first').value)
  while (
    books.some(
      (b) =>
        b.number === n ||
        b.title.toLowerCase() ===
          Preferences.title(outputPattern(config.pattern), series.name, n, chapters).toLowerCase(),
    )
  )
    n++
  const book = { number: n, title: 'Tomo ' + n, chapters: [], replace: config.replace }
  books.splice(index, 0, book)
  Volumes.move(series.chapters, books, chapters, book)
  active = index
}
$('add').onclick = () => edit(() => addBook([...selected]))
function choose(index) {
  active = index
  selected.clear()
  anchor = 0
  draw()
}
function moveSelectionTo(index) {
  if (!selected.size || index === active) return
  edit(() => {
    Volumes.move(series.chapters, books, [...selected], books[index])
    active = index
  })
}

function draw() {
  for (const book of books) {
    localizeBook(book, config, series.name)
  }
  refreshPlan()
  const available = free()
  $('workspace').hidden = $('rollback').hidden = false
  $('rollback').disabled = !historyEdits.length
  if (!books[active] && !available.length) active = 0
  const list = $('list')
  const scroll = list.scrollTop
  list.replaceChildren()
  const entries = [...books, { title: I18n.text('Sin asignar'), chapters: available }]
  entries.forEach((book, i) => {
    const index = i === books.length ? -1 : i
    if (index < 0 && !available.length && !dragging) return
    const row = el(list, 'div')
    row.className = 'volume' + (index === active ? ' chosen' : '')
    row.onclick = () => choose(index)
    row.ondragover = (e) => {
      if (dragging || (index >= 0 && hasCoverImage(e))) {
        e.preventDefault()
        row.classList.add('over')
      }
    }
    row.ondragleave = () => row.classList.remove('over')
    row.ondrop = (e) => {
      e.preventDefault()
      row.classList.remove('over')
      if (dragging) {
        dragging = false
        moveSelectionTo(index)
      } else if (index >= 0 && hasCoverImage(e)) {
        e.stopPropagation()
        setCover(api.filePath(e.dataTransfer.files[0]), book)
      }
    }
    const files = visiblePages(book)
    const image = book.cover || files[0]
    if (image) thumb(row, image)
    const info = button(row, '', null)
    el(info, 'strong', book.title)
    const chapters = book.chapters
    if (chapters.length) {
      const numbers = chapters.map((c) => c.n)
      el(
        info,
        'span',
        I18n.text('Cap. ') +
          (numbers.length <= 2 ? numbers.join(', ') : numbers[0] + ' – ' + numbers.at(-1)),
      )
    }
    el(
      info,
      'small',
      chapters.length +
        I18n.text(' cap. · ') +
        (files.length + Number(!!book.cover && !files.includes(book.cover))) +
        I18n.text(' pág.'),
    )
    if (index >= 0) {
      const menu = button(row, '•••', (e) => {
        e.stopPropagation()
        choose(index)
        actions()
      })
      menu.title = I18n.text('Editar ') + book.title
    }
  })
  list.scrollTop = scroll
  renderEditor(books[active] || entries.at(-1))
  updateSummary()
  const empty = books.flatMap((b) => b.chapters).find((c) => c.pages.every(removed))
  const error =
    Volumes.validate(books) ||
    (empty
      ? I18n.text('El capítulo ') + empty.n + I18n.text(' quedó vacío. Revisa los créditos.')
      : '')
  $('export').disabled = Boolean(error)
  $('export').textContent = I18n.text('Exportar ') + books.length + ' ' + $('format').value
  say(error || summaryText())
  saveSession()
}

function renderEditor(book) {
  const panel = $('editor')
  panel.replaceChildren()
  const title = el(panel, 'div')
  title.className = 'line'
  el(title, 'h2', book.title)
  if (active >= 0) {
    button(title, '✎', actions).title = I18n.text('Editar nombre y opciones (F2)')
    const cover = el(panel, 'div')
    cover.className = 'cover'
    const file = book.cover || visiblePages(book)[0]
    if (file) {
      thumb(cover, file)
      cover.querySelector('img').onclick = () => enlarge(file)
    }
    const tools = el(cover, 'div')
    el(tools, 'strong', I18n.text('Portada'))
    el(tools, 'small', book.cover ? I18n.text('Personalizada') : I18n.text('Primera página'))
    button(tools, I18n.text('Elegir portada'), async () => setCover(await api.cover()))
    if (book.cover) button(tools, I18n.text('Restablecer'), () => edit(() => delete book.cover))
    cover.ondragover = (e) => {
      if (!dragging && hasCoverImage(e)) {
        e.preventDefault()
        cover.classList.add('over')
      }
    }
    cover.ondragleave = () => cover.classList.remove('over')
    cover.ondrop = (e) => {
      e.preventDefault()
      cover.classList.remove('over')
      const image = e.dataTransfer.files[0]
      if (image?.type.startsWith('image/')) {
        e.stopPropagation()
        setCover(api.filePath(image))
      }
    }
    const range = el(panel, 'div')
    range.className = 'range'
    const limits = [I18n.text('Desde'), I18n.text('Hasta')].map((label, k) => {
      const sel = el(el(range, 'label', label), 'select')
      sel.add(new Option(I18n.text('Elegir'), ''))
      series.chapters.forEach((c, i) => sel.add(new Option(c.n, i)))
      const item = k ? book.chapters.at(-1) : book.chapters[0]
      sel.value = item ? series.chapters.indexOf(item) : ''
      sel.onchange = () => {
        if (limits.some((input) => input.value === '')) return
        const [a, b] = limits.map((input) => Number(input.value))
        if (a > b) return say(I18n.text('El capítulo inicial debe ser anterior o igual al final.'))
        edit(() => Volumes.range(series.chapters, books, active, a, b))
      }
      return sel
    })
  }
  el(panel, 'h3', active < 0 ? I18n.text('Disponibles') : I18n.text('Capítulos incluidos'))
  const chips = el(panel, 'div')
  chips.className = 'chips'
  const refresh = () => {
    Array.from(chips.children).forEach((node, i) =>
      node.setAttribute('aria-pressed', selected.has(book.chapters[i])),
    )
    $('transfer').hidden = !selected.size
    $('add').textContent = selected.size
      ? I18n.text('＋ Crear con selección')
      : I18n.text('＋ Añadir tomo')
  }
  book.chapters.forEach((chapter, i) => {
    const chip = button(chips, chapter.n, (e) => {
      if (e.detail > 1) return
      const toggle = selected.size === 1 && selected.has(chapter)
      if (!e.ctrlKey && !e.shiftKey && !toggle) selected.clear()
      if (e.shiftKey)
        book.chapters
          .slice(Math.min(anchor, i), Math.max(anchor, i) + 1)
          .forEach((c) => selected.add(c))
      else {
        if (selected.has(chapter)) selected.delete(chapter)
        else selected.add(chapter)
        anchor = i
      }
      refresh()
    })
    chip.ondblclick = () => previewChapter(book, chapter)
    chip.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        previewChapter(book, chapter)
      }
    }
    chip.draggable = true
    chip.ondragstart = (e) => {
      if (!selected.has(chapter)) selected = new Set([chapter])
      dragging = true
      e.dataTransfer.setData('text/plain', chapter.n)
      refresh()
    }
    chip.ondragend = () => {
      dragging = false
      document.querySelectorAll('.over').forEach((n) => n.classList.remove('over'))
    }
  })
  const transfer = el(panel, 'select')
  transfer.id = 'transfer'
  transfer.add(new Option(I18n.text('Mover selección a…'), ''))
  books.forEach((b, i) => {
    if (i !== active) transfer.add(new Option(b.title, i))
  })
  if (active >= 0) transfer.add(new Option(I18n.text('Sin asignar'), -1))
  transfer.onchange = () => {
    if (transfer.value) moveSelectionTo(Number(transfer.value))
  }
  refresh()
  el(
    panel,
    'small',
    I18n.text(
      'Doble clic para ver las páginas. Arrastra capítulos a otro tomo o selecciónalos con Ctrl o Mayús.',
    ),
  )
}

function actions() {
  const book = books[active]
  const modal = $('actions')
  $('title').value = book.title
  $('nameError').textContent = ''
  $('rename').onsubmit = (e) => {
    e.preventDefault()
    const title = $('title').value.trim()
    const error = Volumes.validate(
      books.map((b) => ({ ...b, title: b === book ? title : b.title })),
      true,
    )
    if (error) return ($('nameError').textContent = error)
    modal.close()
    edit(() => {
      book.title = title
      book.renamed = true
    })
  }
  const commands = $('commands')
  commands.replaceChildren()
  function command(label, change) {
    button(commands, label, () => {
      modal.close()
      edit(change)
    })
  }
  if (book.chapters.length > 1) {
    const split = el(commands, 'select')
    book.chapters
      .slice(1)
      .forEach((c, i) => split.add(new Option(I18n.text('Desde el capítulo ') + c.n, i + 1)))
    command(I18n.text('Dividir tomo'), () =>
      addBook(book.chapters.slice(Number(split.value)), active + 1),
    )
  }
  if (active < books.length - 1) {
    command(I18n.text('Fusionar con el siguiente'), () => {
      const next = books.splice(active + 1, 1)[0]
      Volumes.move(series.chapters, books, next.chapters, book)
    })
  }
  for (const offset of [-1, 1]) {
    if (books[active + offset])
      command(offset < 0 ? I18n.text('Subir tomo') : I18n.text('Bajar tomo'), () => {
        books.splice(active, 1)
        active += offset
        books.splice(active, 0, book)
      })
  }
  command(I18n.text('Eliminar tomo y liberar capítulos'), () => {
    books.splice(active, 1)
    active = Math.min(active, books.length - 1)
  })
  $('dismiss').onclick = () => modal.close()
  modal.showModal()
  $('title').select()
}

async function setCover(file, target = books[active]) {
  if (!file) return
  const book = target
  if (skip.has(file))
    return say(I18n.text('Primero recupera esa página desde la revisión de créditos.'))
  try {
    await api.thumb(file)
    if (books.includes(book)) edit(() => (book.cover = file))
  } catch {
    say(I18n.text('No se pudo abrir la imagen de portada.'))
  }
}

const reader = $('reader')
let previewId = 0
function previewChapter(book, chapter, chooseCover) {
  const selector = $('chapter')
  selector.replaceChildren()
  book.chapters.forEach((c, i) => selector.add(new Option(I18n.text('Capítulo ') + c.n, i)))
  selector.value = book.chapters.indexOf(chapter)
  const slider = $('slider')
  async function display(index) {
    const current = book.chapters[selector.value]
    slider.max = current.pages.length
    slider.value = index + 1
    const file = current.pages[index]
    const id = ++previewId
    $('pageInfo').textContent =
      index + 1 + ' / ' + current.pages.length + (removed(file) ? I18n.text(' · En papelera') : '')
    $('before').disabled = index === 0
    $('after').disabled = index === current.pages.length - 1
    $('useCover').hidden = !chooseCover && active < 0
    $('useCover').disabled = true
    $('page').hidden = true
    $('page').alt = I18n.text('Cargando…')
    try {
      const url = await api.zoom(file)
      if (id !== previewId) return
      $('page').src = url
      $('page').hidden = false
      $('useCover').disabled = skip.has(file)
      $('useCover').onclick = () => {
        reader.close()
        if (chooseCover) chooseCover(file)
        else edit(() => (book.cover = file))
      }
    } catch {
      if (id === previewId) $('pageInfo').textContent = I18n.text('No se pudo abrir la página.')
    }
  }
  selector.onchange = () => display(0)
  $('before').onclick = () => display(Number(slider.value) - 2)
  $('after').onclick = () => display(Number(slider.value))
  slider.oninput = () => display(Number(slider.value) - 1)
  reader.onkeydown = (e) => {
    if (
      e.target === selector &&
      e.key.startsWith('Arrow') &&
      !['ArrowLeft', 'ArrowRight'].includes(e.key)
    )
      return
    if (['Home', 'End'].includes(e.key)) {
      e.preventDefault()
      display(e.key === 'Home' ? 0 : book.chapters[selector.selectedIndex].pages.length - 1)
      return
    }
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      if (e.ctrlKey) {
        e.preventDefault()
        const next = selector.selectedIndex + (e.key === 'ArrowLeft' ? -1 : 1)
        if (book.chapters[next]) {
          selector.selectedIndex = next
          display(0)
        }
        return
      }
      e.preventDefault()
      $(e.key === 'ArrowLeft' ? 'before' : 'after').click()
    }
  }
  $('exitReader').onclick = () => reader.close()
  reader.showModal()
  display(0)
}
