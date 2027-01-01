const transfer = $('exportProgress')
const results = $('results'),
  controls = $('controls')
const sumField = (rows, key) => rows.reduce((n, row) => n + row[key], 0)
const sizeText = (n) =>
  n >= 1073741824
    ? (n / 1073741824).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' GB'
    : n >= 1048576
      ? (n / 1048576).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' MB'
      : Math.ceil(n / 1024) + ' KB'
let stopRequested = false
let running

function showStep(title, subtitle = '') {
  $('operation').textContent = title
  $('estimate').textContent = subtitle
  results.replaceChildren()
  controls.replaceChildren()
  $('meter').hidden = true
}
function allowCancel() {
  $('meter').hidden = false
  $('meter').removeAttribute('value')
  button(controls, 'Minimizar', () => api.minimize())
  const stop = button(controls, 'Cancelar', () => {
    stopRequested = true
    stop.disabled = true
    stop.textContent = 'Cancelando…'
    api.cancel()
  })
}
transfer.oncancel = (e) => {
  if (exporting) e.preventDefault()
}
api.progress((done, total) => {
  if (!running) return
  const { start, counts } = running
  let left = done,
    index = 0
  while (index < counts.length - 1 && left > counts[index]) left -= counts[index++]
  $('meter').max = total
  $('meter').value = done
  const elapsed = Math.floor((Date.now() - start) / 1000)
  $('estimate').textContent =
    (counts.length ? 'Tomo ' + (index + 1) + ' de ' + counts.length + ' · ' : '') +
    done +
    ' / ' +
    total +
    ' páginas · ' +
    elapsed +
    ' s' +
    (done === total && counts.length
      ? ' · Verificando…'
      : done && elapsed
        ? ' · Quedan aprox. ' + Math.ceil((elapsed * (total - done)) / done) + ' s'
        : '')
})

async function checkTasks(selection, root, pending) {
  const available = await api.space(root)
  let reserved = 0
  const tasks = []
  for (const j of selection) {
    if (stopRequested) break
    const { notes, trash, error } = inspectJob(j)
    const prior = pending?.get(j)
    const volumes = prior?.volumes || j.books
    const task = {
      j,
      trash,
      volumes,
      prior,
      errors: [],
      warnings: notes.map((text) => ({ text })),
      estimates: [],
    }
    tasks.push(task)
    if (j.error || error) task.errors.push(j.error || error)
    for (const name of j.series.empty || []) task.errors.push('Capítulo sin imágenes · ' + name)
    if (task.errors.length) continue
    $('operation').textContent = 'Revisando · ' + j.series.name
    running = { counts: [], start: Date.now() }
    try {
      const check = await api.preflight(volumes, [...j.skip], trash, j.config)
      task.errors.push(...check.errors)
      task.warnings.push(...check.warnings)
      task.estimates = check.estimates
      task.volumes = volumes.map((b) =>
        check.missing.includes(b.title) ? { ...b, cover: null } : b,
      )
      let used = reserved
      for (const row of check.estimates) {
        if (used + row.bin + 2 * row.bytes > available) {
          task.errors.push('Espacio insuficiente para ' + row.title + ' según la estimación.')
          break
        }
        used += row.bin + row.bytes * (j.config.folders ? 2 : 1)
      }
      if (!task.errors.length) reserved = used
    } catch (e) {
      task.errors.push(readableError(e.message))
    }
  }
  running = null
  return { tasks, available }
}

function reviewTasks(tasks, available) {
  const ready = tasks.filter((t) => !t.errors.length)
  const rows = ready.flatMap((t) => t.estimates)
  showStep(
    'Revisar exportación',
    bookCount(rows.length) +
      ' · ' +
      sumField(rows, 'pages') +
      ' páginas · ' +
      sizeText(sumField(rows, 'bytes')) +
      ' estimados · ' +
      sizeText(available) +
      ' libres',
  )
  return new Promise((resolve) => {
    function finish(ok) {
      transfer.oncancel = (e) => {
        if (exporting) e.preventDefault()
      }
      if (!ok) {
        say('Revisión finalizada.')
        transfer.close()
      }
      resolve(ok)
    }
    transfer.oncancel = (e) => {
      e.preventDefault()
      finish(false)
    }
    for (const { j, errors, warnings, estimates } of tasks) {
      const panel = el(results, 'div')
      panel.className = 'checkBlock'
      el(panel, 'strong', j.series.name + ' · ' + j.config.format)
      for (const row of estimates) {
        const line = el(panel, 'div')
        line.className = 'checkLine'
        el(line, 'span', row.title + ' · ' + row.chapters + ' cap. · ' + row.pages + ' pág.')
        el(line, 'span', '≈ ' + sizeText(row.bytes))
      }
      for (const error of errors)
        el(panel, 'p', 'No se exportará · ' + error).className = 'checkError'
      if (!errors.length && !warnings.length) el(panel, 'small', 'Sin incidencias')
      for (const { text, chapter } of warnings) {
        const line = el(panel, 'div')
        line.className = 'checkLine checkWarning'
        el(line, 'span', text)
        if (!j.error)
          button(line, 'Revisar', () => {
            finish(false)
            activate(j)
            if (chapter) {
              const book = j.books.find((b) => b.chapters.some((c) => c.n === chapter))
              active = j.books.indexOf(book)
              draw()
              previewChapter(
                book,
                book.chapters.find((c) => c.n === chapter),
              )
            } else if (text.includes('créditos')) $('check').click()
            else if (/duplicados|portada/.test(text)) $('manage').click()
          })
      }
    }
    button(controls, 'Volver', () => finish(false))
    if (ready.length)
      button(
        controls,
        ready.length === tasks.length ? 'Exportar tomos' : 'Exportar solo las válidas',
        () => finish(true),
      ).className = 'red'
  })
}

async function executeTasks(tasks, root) {
  const retry = new Map(),
    used = new Set(),
    entries = []
  const start = Date.now()
  showStep('Exportando tomos')
  allowCancel()
  for (const [i, task] of tasks.entries()) {
    const { j, volumes, trash, errors, prior, estimates } = task
    const name = j.series.name
    let out = prior?.out
    let completed = [],
      issue = errors.join(' · ')
    if (!issue && stopRequested) issue = 'Sin procesar'
    if (!issue) {
      $('operation').textContent = i + 1 + ' / ' + tasks.length + ' · ' + name
      $('meter').removeAttribute('value')
      $('estimate').textContent = 'Preparando tomos…'
      running = { counts: volumes.map((b) => pages(b).length), start: Date.now() }
      try {
        const result = await api.build(name, volumes, [...j.skip], j.config.format.toLowerCase(), {
          preferences: j.config,
          keepFolders: j.config.folders,
          trash,
          destination: root,
          resume: out,
          copy: used.has(name.toLowerCase()),
        })
        if (!result) {
          issue = 'Cancelada'
          stopRequested = true
        } else {
          completed = result.completed
          out = result.out || out
          issue = result.error && readableError(result.error)
          if (out) used.add(out.split(/[\\/]/).at(-1).toLowerCase())
        }
      } catch (e) {
        issue = readableError(e.message)
      }
      if (issue && !preferences.continueErrors) stopRequested = true
    }
    if (issue) retry.set(j, { volumes: volumes.slice(completed.length), out })
    entries.push({
      name,
      out,
      issue,
      completed,
      stats: estimates.slice(0, completed.length),
      format: j.config.format,
    })
  }
  running = null
  return { retry, entries, seconds: Math.ceil((Date.now() - start) / 1000) }
}

function summary({ retry, entries, seconds }, batch, root) {
  const stats = entries.flatMap((e) => e.stats),
    done = entries.flatMap((e) => e.completed)
  const title = retry.size ? 'Exportación incompleta' : 'Exportación completada'
  const message =
    bookCount(done.length) +
    ' · ' +
    sumField(stats, 'chapters') +
    ' capítulos · ' +
    sumField(done, 'pages') +
    ' páginas · ' +
    sizeText(sumField(done, 'bytes')) +
    ' · ' +
    seconds +
    ' s'
  showStep(title, message)
  const lines = [title, new Date().toLocaleString('es-CL'), message]
  for (const entry of entries) {
    const { name, format, out, issue, completed } = entry
    const block = el(results, 'div')
    block.className = 'checkBlock'
    const line = el(block, 'div')
    line.className = 'checkLine'
    const label =
      name +
      ' · ' +
      format +
      ' · ' +
      bookCount(completed.length) +
      ' · ' +
      sizeText(sumField(completed, 'bytes'))
    el(line, 'strong', label)
    lines.push('', label)
    if (out) {
      button(line, 'Abrir', () => api.reveal(out))
      lines.push(out)
    }
    for (const book of completed)
      lines.push(book.title + ' · ' + book.pages + ' páginas · ' + sizeText(book.bytes))
    if (issue) {
      el(block, 'p', issue).className = 'checkError'
      lines.push(issue)
    }
  }
  const totals =
    'Imágenes convertidas · ' +
    sumField(stats, 'converted') +
    '   /   Créditos separados · ' +
    sumField(stats, 'credits') +
    '   /   Duplicados excluidos · ' +
    sumField(stats, 'duplicates')
  const level = done.length
    ? 'Verificación ' +
      (preferences.fullCheck ? 'completa' : 'básica') +
      ' superada · ' +
      bookCount(done.length)
    : 'Sin tomos verificados'
  el(results, 'p', totals)
  el(results, 'small', level)
  lines.push('', totals, level)
  const save = button(controls, 'Guardar informe', async () => {
    try {
      if (await api.report(lines.join('\r\n'))) save.textContent = 'Informe guardado'
    } catch (error) {
      notifyProblem(error.message)
    }
  })
  if (retry.size)
    button(controls, 'Reintentar pendientes', () => {
      transfer.close()
      exportJobs([...retry.keys()], batch, retry, root)
    })
  button(controls, 'Finalizar', () => transfer.close()).className = 'red'
  say(message)
  const folder = done.length ? (batch ? root : entries[0].out) : null
  api.finish(folder, title + ' · ' + bookCount(done.length))
}

async function exportJobs(selection, batch, pending, destination) {
  if (exporting || !selection.length || selection.some((j) => !j || j.waiting)) return
  exporting = true
  stopRequested = false
  try {
    const root =
      destination ||
      (batch && outputRoot) ||
      (await api.chooseRoot(batch ? preferences : selection[0].config))
    if (!root) return
    if (batch) outputRoot = root
    updateTotals()
    showStep('Revisando páginas')
    transfer.showModal()
    allowCancel()
    const { tasks, available } = await checkTasks(selection, root, pending)
    if (stopRequested) {
      say('Revisión cancelada.')
      return transfer.close()
    }
    if (preferences.alwaysReview || tasks.some((t) => t.errors.length || t.warnings.length)) {
      if (!(await reviewTasks(tasks, available))) return
    }
    summary(await executeTasks(tasks, root), batch, root)
  } catch (error) {
    transfer.close()
    notifyProblem(error.message)
  } finally {
    exporting = false
    running = null
    analyzeNext()
  }
}
$('runBatch').onclick = () => exportJobs(chosenJobs(), true)
$('export').onclick = () => exportJobs([focused], false)
