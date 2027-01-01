let current = 0
let draft
let reviewed
let historyStack
let touched
const viewer = $('viewer')

function updateSummary() {
  const pending = groups.filter((g) => g.pending).reduce((n, g) => n + g.items.length, 0)
  $('summary').textContent = skip.size + ' a papelera · ' + pending + ' por revisar'
  $('check').disabled = !groups.length
  $('check').textContent = groups.length
    ? 'Revisar grupos (' + groups.length + ')'
    : 'Sin coincidencias'
}

function openReview() {
  draft = new Set(skip)
  reviewed = new Set()
  historyStack = []
  touched = new Set()
  current = Math.max(
    0,
    groups.findIndex((g) => g.pending),
  )
  $('error').textContent = ''
  dialog.showModal()
  renderGroup()
}

async function enlarge(file) {
  const img = viewer.querySelector('img')
  img.removeAttribute('src')
  viewer.showModal()
  try {
    img.src = await api.zoom(file)
  } catch (error) {
    viewer.close()
    $('error').textContent = readableError(error.message)
  }
}

function renderGroup() {
  const group = groups[current]
  $('position').textContent = 'Grupo ' + (current + 1) + ' de ' + groups.length
  $('reason').textContent = group.reason
  $('prev').disabled = current === 0
  $('next').disabled = current === groups.length - 1
  $('undo').disabled = !historyStack.length
  const count = group.items.filter((item) => draft.has(item.file)).length
  const pending = groups.filter((g, i) => g.pending && !reviewed.has(i)).length
  $('hint').textContent =
    count + ' de ' + group.items.length + ' a papelera · ' + pending + ' grupos pendientes'
  const panel = $('review')
  panel.replaceChildren()
  panel.scrollTop = 0
  for (const item of group.items) {
    const tile = el(panel, 'div')
    const preview = el(tile, 'button')
    preview.title = 'Ampliar página'
    thumb(preview, item.file)
    preview.onclick = () => enlarge(item.file)
    const label = el(tile, 'label')
    const box = el(label, 'input')
    box.type = 'checkbox'
    box.checked = draft.has(item.file)
    box.onchange = () => decide([item], box.checked, false)
    el(label, 'span', 'Cap. ' + item.chapter + ' · ' + item.file.split(/[\\/]/).pop())
  }
}

function decide(items, separate, advance) {
  historyStack.push({
    current,
    draft: new Set(draft),
    reviewed: new Set(reviewed),
    touched: new Set(touched),
  })
  for (const { file } of items) {
    touched.add(file)
    if (separate && !books.some((book) => book.cover === file)) draft.add(file)
    else draft.delete(file)
  }
  if (groups[current].items.every((item) => touched.has(item.file))) reviewed.add(current)
  if (
    advance &&
    current + 1 < groups.length &&
    (!groups[current].pending || groups[current + 1].pending)
  )
    current++
  const scroll = $('review').scrollTop
  renderGroup()
  if (!advance) $('review').scrollTop = scroll
}

function undoDecision() {
  if (!historyStack.length) return
  ;({ current, draft, reviewed, touched } = historyStack.pop())
  renderGroup()
}

async function saveReview() {
  const changes = {}
  for (const group of groups) {
    for (const item of group.items) {
      if (item.key && touched.has(item.file)) changes[item.key] = draft.has(item.file)
    }
  }
  dialog.inert = true
  try {
    if (config.memory && Object.keys(changes).length) await api.remember(changes)
    groups = groups
      .flatMap((group) => {
        if (!group.pending) return [group]
        const pending = group.items.filter((item) => !touched.has(item.file))
        const decided = group.items.filter((item) => touched.has(item.file))
        return [
          { ...group, items: pending },
          { ...group, items: decided, pending: false },
        ].filter((g) => g.items.length)
      })
      .sort((a, b) => Number(b.pending) - Number(a.pending))
    skip = draft
    dialog.close()
    draw()
  } catch (error) {
    $('error').textContent = readableError(error.message)
  } finally {
    dialog.inert = false
  }
}

$('check').onclick = openReview
$('close').onclick = saveReview
$('prev').onclick = () => {
  current--
  renderGroup()
}
$('next').onclick = () => {
  current++
  renderGroup()
}
$('keep').onclick = () => decide(groups[current].items, false, true)
$('remove').onclick = () => decide(groups[current].items, true, true)
$('undo').onclick = undoDecision
$('back').onclick = () => viewer.close()
dialog.onkeydown = (event) => {
  if (dialog.inert) return
  const action = { ArrowLeft: 'keep', ArrowRight: 'remove', Enter: 'close' }[event.key]
  if (action || (event.ctrlKey && event.key.toLowerCase() === 'z')) {
    event.preventDefault()
    if (!event.repeat) $(action || 'undo').click()
  }
}

$('detect').onclick = () =>
  work(async () => {
    if (!$('limit').checkValidity()) throw Error('Usa un valor entre 0 y 64.')
    const found = await api.detect(pages(series), +$('limit').value)
    if (!found) return
    const byReference = new Map()
    for (const { file, ref } of found) {
      if (!byReference.has(ref)) byReference.set(ref, [])
      const chapter = series.chapters.find((c) => c.pages.includes(file)).n
      byReference.get(ref).push({ file, chapter })
    }
    if (!found.length) return 'Sin coincidencias con tus referencias.'
    const files = new Set(found.map((item) => item.file))
    groups = groups
      .map((g) => ({ ...g, items: g.items.filter((i) => !files.has(i.file)) }))
      .filter((g) => g.items.length)
    for (const [ref, items] of byReference) {
      groups.unshift({ reason: 'Referencia · ' + ref.split(/[\\/]/).pop(), items, pending: true })
    }
    updateSummary()
    setTimeout(openReview, 0)
    return found.length + ' coincidencias para revisar.'
  })
