function ask(title, text, action, destructive = false, information = false) {
  const panel = $('notice')
  if (panel.open) return Promise.resolve(false)
  $('noticeTitle').textContent = title
  $('noticeText').textContent = text
  $('accept').textContent = action
  $('accept').classList.toggle('destructive', destructive)
  $('decline').hidden = information
  panel.returnValue = ''
  return new Promise((resolve) => {
    panel.addEventListener('close', () => resolve(panel.returnValue === 'accept'), { once: true })
    panel.showModal()
    if (information) $('accept').focus()
  })
}

function readableError(problem) {
  const text = String(problem).replace(/Error invoking remote method '[^']+': (Error: )?/g, '')
  if (/\bENOENT\b/.test(text))
    return I18n.text(
      'No se encontró el archivo o la carpeta. Comprueba si se movió o cambió de nombre.',
    )
  if (/\b(EPERM|EACCES)\b/.test(text))
    return I18n.text(
      'Tomori no tiene acceso. Revisa los permisos de la carpeta o elige otra ubicación.',
    )
  if (/\b(EBUSY|ETXTBSY)\b/.test(text))
    return I18n.text(
      'El archivo está en uso. Ciérralo en la otra aplicación y vuelve a intentarlo.',
    )
  if (/\bENOSPC\b/.test(text))
    return I18n.text('El disco está lleno. Libera espacio o selecciona otra carpeta de destino.')
  return text
}

function notifyProblem(problem) {
  return ask(
    I18n.text('No se pudo completar la operación'),
    readableError(problem),
    I18n.text('Entendido'),
    false,
    true,
  )
}

function syncSidebar() {
  $('collapse').setAttribute(
    'aria-expanded',
    String(!document.querySelector('main').classList.contains('compact')),
  )
}
$('collapse').addEventListener('click', () => queueMicrotask(syncSidebar))

const dropHint = $('dropHint')
function clearHint() {
  dropHint.hidden = true
}
window.addEventListener('dragover', (e) => {
  if (document.body.inert || document.querySelector('dialog[open]')) return clearHint()
  const items = Array.from(e.dataTransfer.items)
  dropHint.hidden = !items.some((item) => item.kind === 'file' && !item.type.startsWith('image/'))
})
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) clearHint()
})
for (const name of ['drop', 'dragend', 'blur']) window.addEventListener(name, clearHint, true)

function hasCoverImage(event) {
  return event.dataTransfer.items[0]?.type.startsWith('image/')
}
