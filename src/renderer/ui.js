const $ = (id) => document.getElementById(id)
const dialog = document.querySelector('dialog'),
  bar = document.querySelector('progress')
let series,
  books = [],
  groups = [],
  skip = new Set()
const say = (s) => ($('status').textContent = s)
const pages = (b) => b.chapters.flatMap((c) => c.pages)
function el(parent, type, text) {
  const node = document.createElement(type)
  if (text !== undefined) node.textContent = text
  parent.append(node)
  return node
}
const previews = new Map()
function loadPreview(img) {
  const file = img.dataset.file
  img.alt = 'Cargando…'
  if (!previews.has(file)) {
    if (previews.size >= 100) previews.delete(previews.keys().next().value)
    previews.set(file, api.thumb(file))
  }
  previews
    .get(file)
    .then((url) => (img.src = url))
    .catch(() => {
      previews.delete(file)
      img.alt = 'Sin vista previa'
    })
}
const observer = new IntersectionObserver((entries) => {
  for (const e of entries)
    if (e.isIntersecting) {
      observer.unobserve(e.target)
      loadPreview(e.target)
    }
})
function thumb(parent, file) {
  const img = el(parent, 'img')
  img.dataset.file = file
  if (
    parent.closest('#review,#editor,#coverManager') ||
    (parent.closest('#list') && books.length <= 4)
  )
    loadPreview(img)
  else observer.observe(img)
}
api.progress((a, b) => {
  bar.max = b
  bar.value = a
  say('Procesando páginas · ' + a + ' / ' + b)
})
async function work(fn) {
  document.body.inert = true
  bar.hidden = false
  bar.removeAttribute('value')
  say('Esperando selección…')
  try {
    say((await fn()) || 'Listo para continuar.')
  } catch (e) {
    say(readableError(e.message))
  } finally {
    bar.hidden = true
    document.body.inert = false
  }
}
function sample() {
  const shelf = $('shelf')
  shelf.replaceChildren()
  const mode = $('mode').selectedIndex
  const count = Math.max(1, Math.min(9999, Math.floor(+$('size').value)))
  const first = Math.max(1, Math.min(9999, Math.floor(+$('first').value)))
  for (let i = 0; i < (mode === 2 ? 1 : 3); i++) {
    const item = el(shelf, 'figure')
    const book = el(item, 'div', ['Tomo', 'Capítulo', 'Serie', 'Tomo'][mode])
    book.className = 'book'
    el(book, 'strong', mode === 2 ? '1' : mode === 1 ? i + 1 : first + i)
    el(book, 'small', 'Tu portada')
    el(
      item,
      'figcaption',
      mode === 2
        ? 'Serie completa'
        : mode === 1
          ? 'Capítulo ' + (i + 1)
          : mode === 3
            ? 'Sin asignar'
            : count === 1
              ? 'Capítulo ' + (i + 1)
              : 'Capítulos ' + (i * count + 1) + ' a ' + (i + 1) * count,
    )
  }
}
sample()
for (const id of ['size', 'first'])
  $(id).oninput = () => {
    if (!series) sample()
  }
