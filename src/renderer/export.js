const transfer = $('exportProgress')
const results = $('results'),
  controls = $('controls')
const sumField = (rows, key) => rows.reduce((n, row) => n + row[key], 0)
const sizeText = (n) =>
  n >= 1073741824
    ? (n / 1073741824).toLocaleString(I18n.locale, { maximumFractionDigits: 1 }) + ' GB'
    : n >= 1048576
      ? (n / 1048576).toLocaleString(I18n.locale, { maximumFractionDigits: 1 }) + ' MB'
      : Math.ceil(n / 1024) + ' KB'
let stopRequested = false
let running

function showStep(title, subtitle = '') {
  $('closeSummary').hidden = true
  $('operation').textContent = title
  $('estimate').textContent = subtitle
  results.replaceChildren()
  controls.replaceChildren()
  $('meter').hidden = true
}
function allowCancel() {
  $('meter').hidden = false
  $('meter').removeAttribute('value')
  button(controls, I18n.text('Minimizar'), () => api.minimize())
  const stop = button(controls, I18n.text('Cancelar'), () => {
    stopRequested = true
    stop.disabled = true
    stop.textContent = I18n.text('Cancelando…')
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
    (counts.length
      ? I18n.text('Tomo ') + (index + 1) + I18n.text(' de ') + counts.length + ' · '
      : '') +
    done +
    ' / ' +
    total +
    I18n.text(' páginas · ') +
    elapsed +
    ' s' +
    (done === total && counts.length
      ? I18n.text(' · Verificando…')
      : done && elapsed
        ? I18n.text(' · Quedan aprox. ') + Math.ceil((elapsed * (total - done)) / done) + ' s'
        : '')
})

function checkSpace(tasks, available) {
  let reserved = 0
  let insufficient = false
  for (const task of tasks) {
    if (task.errors.length) continue
    const { j } = task
    let used = reserved
    for (const row of task.estimates) {
      if (used + row.bin + 2 * row.bytes > available) {
        insufficient = true
        task.errors.push(
          I18n.text('Espacio insuficiente para ') + row.title + I18n.text(' según la estimación.'),
        )
        break
      }
      used += row.bin + row.bytes * (j.config.folders ? 2 : 1)
    }
    if (!task.errors.length) reserved = used
  }
  return insufficient
}
async function checkTasks(selection, pending) {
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
      warnings: notes,
      estimates: [],
    }
    tasks.push(task)
    if (j.error || error) task.errors.push(j.error || error)
    for (const name of j.series.empty || [])
      task.errors.push(I18n.text('Capítulo sin imágenes · ') + name)
    if (task.errors.length) continue
    $('operation').textContent = I18n.text('Revisando · ') + j.series.name
    running = { counts: [], start: Date.now() }
    try {
      const check = await api.preflight(volumes, [...j.skip], trash, j.config)
      task.errors.push(...check.errors)
      task.warnings.push(...check.warnings)
      task.estimates = check.estimates
      task.volumes = volumes.map((b) =>
        check.missing.includes(b.title) ? { ...b, cover: null } : b,
      )
    } catch (e) {
      task.errors.push(readableError(e.message))
    }
  }
  running = null
  return tasks
}

function reviewTasks(tasks, available = null) {
  const ready = tasks.filter((t) => !t.errors.length)
  const rows = ready.flatMap((t) => t.estimates)
  showStep(
    I18n.text('Revisar exportación'),
    bookCount(rows.length) +
      ' · ' +
      sumField(rows, 'pages') +
      I18n.text(' páginas · ') +
      sizeText(sumField(rows, 'bytes')) +
      I18n.text(' estimados') +
      (available === null ? '' : ' · ' + sizeText(available) + I18n.text(' libres')),
  )
  return new Promise((resolve) => {
    function finish(ok) {
      transfer.oncancel = (e) => {
        if (exporting) e.preventDefault()
      }
      if (!ok) {
        say(I18n.text('Revisión finalizada.'))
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
      for (const note of warnings) if (note.gap) el(panel, 'p', note.text).className = 'chapterGap'
      if (j.groups.length && !j.error) {
        const line = el(panel, 'div')
        const pending = j.groups.some((g) => g.pending)
        line.className = pending ? 'checkLine checkWarning' : 'checkLine'
        el(
          line,
          'span',
          pending
            ? I18n.text('Se conservarán los créditos pendientes')
            : I18n.text('Páginas separadas') + ' · ' + j.skip.size,
        )
        button(line, I18n.text('Revisar créditos'), () => finish({ credits: j }))
      }
      for (const row of estimates) {
        const line = el(panel, 'div')
        line.className = 'checkLine'
        el(
          line,
          'span',
          row.title + ' · ' + row.chapters + I18n.text(' cap. · ') + row.pages + I18n.text(' pág.'),
        )
        el(line, 'span', '≈ ' + sizeText(row.bytes))
      }
      for (const error of errors)
        el(panel, 'p', I18n.text('No se exportará · ') + error).className = 'checkError'
      if (!errors.length && !warnings.length) el(panel, 'small', I18n.text('Sin incidencias'))
      for (const { text, chapter, action, gap } of warnings) {
        if (gap) continue
        if (action === 'check' && !j.error) continue
        const line = el(panel, 'div')
        line.className = 'checkLine checkWarning'
        el(line, 'span', text)
        if (!j.error)
          button(line, I18n.text('Revisar'), () => {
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
            } else if (action) $(action).click()
          })
      }
    }
    button(controls, I18n.text('Volver'), () => finish(false))
    if (ready.length)
      button(
        controls,
        ready.length === tasks.length
          ? I18n.text('Exportar tomos')
          : I18n.text('Exportar solo las válidas'),
        () => finish(true),
      ).className = 'red'
  })
}

async function executeTasks(tasks, root) {
  const retry = new Map(),
    used = new Set(),
    entries = []
  const start = Date.now()
  showStep(I18n.text('Exportando tomos'))
  allowCancel()
  for (const [i, task] of tasks.entries()) {
    const { j, volumes, trash, errors, prior, estimates } = task
    const name = j.series.name
    let out = prior?.out
    let completed = [],
      issue = errors.join(' · ')
    if (!issue && stopRequested) issue = I18n.text('Sin procesar')
    if (!issue) {
      $('operation').textContent = i + 1 + ' / ' + tasks.length + ' · ' + name
      $('meter').removeAttribute('value')
      $('estimate').textContent = I18n.text('Preparando tomos…')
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
          issue = I18n.text('Cancelada')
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
  const title = retry.size
    ? I18n.text('Exportación incompleta')
    : I18n.text('Exportación completada')
  const message =
    bookCount(done.length) +
    ' · ' +
    sumField(stats, 'chapters') +
    I18n.text(' capítulos · ') +
    sumField(done, 'pages') +
    I18n.text(' páginas · ') +
    sizeText(sumField(done, 'bytes')) +
    ' · ' +
    seconds +
    ' s'
  showStep(title, message)
  $('closeSummary').hidden = false
  $('closeSummary').onclick = () => transfer.close()
  const lines = [title, new Date().toLocaleString(I18n.locale), message]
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
      button(line, I18n.text('Abrir carpeta'), async () => {
        try {
          const error = await api.reveal(out)
          if (error) notifyProblem(error)
        } catch (error) {
          notifyProblem(readableError(error.message))
        }
      })
      lines.push(out)
    }
    for (const book of completed)
      lines.push(book.title + ' · ' + book.pages + I18n.text(' páginas · ') + sizeText(book.bytes))
    if (issue) {
      el(block, 'p', issue).className = 'checkError'
      lines.push(issue)
    }
  }
  const totals =
    I18n.text('Imágenes convertidas · ') +
    sumField(stats, 'converted') +
    I18n.text('   /   Créditos separados · ') +
    sumField(stats, 'credits') +
    I18n.text('   /   Duplicados excluidos · ') +
    sumField(stats, 'duplicates')
  const level = done.length
    ? I18n.text(
        preferences.fullCheck
          ? 'Verificación completa superada · '
          : 'Verificación básica superada · ',
      ) + bookCount(done.length)
    : I18n.text('Sin tomos verificados')
  el(results, 'p', totals)
  el(results, 'small', level)
  lines.push('', totals, level)
  const save = button(controls, I18n.text('Guardar informe'), async () => {
    try {
      if (await api.report(lines.join('\r\n'))) save.textContent = I18n.text('Informe guardado')
    } catch (error) {
      notifyProblem(error.message)
    }
  })
  if (retry.size)
    button(controls, I18n.text('Reintentar pendientes'), () => {
      transfer.close()
      exportJobs([...retry.keys()], batch, retry, root)
    })
  if (retry.size) {
    button(controls, I18n.text('Volver al editor'), () => transfer.close())
  } else {
    const next = el(controls, 'div')
    next.className = 'afterExport'
    el(next, 'strong', I18n.text('¿Qué quieres hacer ahora?'))
    button(next, batch ? I18n.text('Ver series abiertas') : I18n.text('Seguir editando'), () => {
      transfer.close()
      if (batch) showCollection()
    }).className = 'red'
    button(next, I18n.text('Abrir otra serie'), () => {
      transfer.close()
      openSeries(false, undefined, true)
    })
    if (!batch && focused) {
      const currentJob = focused
      button(next, I18n.text('Cerrar serie'), () => {
        transfer.close()
        removeJob(currentJob)
      })
    }
  }
  say(message)
  const folder = done.length ? (batch ? root : entries[0].out) : null
  api.finish(folder, title + ' · ' + bookCount(done.length))
}

async function reviewExportCredits(job) {
  activate(job)
  openReview()
  await new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }))
}

async function exportJobs(selection, batch, pending, destination) {
  if (exporting || !selection.length || selection.some((j) => !j || j.waiting)) return
  exporting = true
  stopRequested = false
  try {
    let root = destination || (batch && outputRoot)
    transfer.showModal()
    let returning = false
    while (true) {
      showStep(I18n.text('Revisando páginas'))
      allowCancel()
      const tasks = await checkTasks(selection, pending)
      if (stopRequested) {
        say(I18n.text('Revisión cancelada.'))
        return transfer.close()
      }
      if (
        returning ||
        preferences.alwaysReview ||
        tasks.some((t) => t.errors.length || t.warnings.length || t.j.groups.length)
      ) {
        const decision = await reviewTasks(tasks)
        if (!decision) return
        if (decision.credits) {
          await reviewExportCredits(decision.credits)
          returning = true
          continue
        }
      }
      showStep(I18n.text('Carpeta de destino'))
      root ||= await api.chooseRoot(batch ? preferences : selection[0].config)
      if (!root) {
        returning = true
        continue
      }
      if (batch) outputRoot = root
      updateTotals()
      const available = await api.space(root)
      if (checkSpace(tasks, available)) {
        const decision = await reviewTasks(tasks, available)
        if (!decision) return
        if (decision.credits) {
          await reviewExportCredits(decision.credits)
          returning = true
          continue
        }
      }
      summary(await executeTasks(tasks, root), batch, root)
      return
    }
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
