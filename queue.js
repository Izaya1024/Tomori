const bookCount = count => count===1?'1 tomo':count+' tomos'
const chosenJobs = () => jobs.filter(j=>j.checked)
function showCollection() {
  if (!jobs.length) return
  renderRows()
  if (!collection.open) collection.showModal()
}
function updateTotals() {
  const selectedJobs=chosenJobs()
  $('selectAll').checked=selectedJobs.length===jobs.length
  $('selectAll').indeterminate=selectedJobs.length>0 && selectedJobs.length<jobs.length
  $('totals').textContent=selectedJobs.length+' de '+jobs.length+' series · '+bookCount(selectedJobs.reduce((n,j)=>n+j.books.length,0))
  $('runBatch').disabled=!selectedJobs.length || selectedJobs.some(j=>j.waiting || j.error)
  $('destinationLabel').textContent=outputRoot || (preferences.destination==='fixed'?preferences.directory:
    preferences.destination==='last'?'Último destino':'Elegir destino al exportar')
}

function removeJob(j) {
  if (!confirm('¿Quitar '+j.series.name+' de la sesión? Se perderá su edición. Los originales se conservan.')) return
  jobs.splice(jobs.indexOf(j),1)
  if (!jobs.length) {
    api.discard().then(()=>location.reload()).catch(error=>alert(error.message))
    return
  }
  if (focused===j) {
    const next=jobs.find(item=>!item.waiting && !item.error)
    if (next) activate(next)
    else {
      focused=series=null
      $('workspace').hidden=$('hero').hidden=true
      $('intro').replaceChildren()
      $('export').disabled=$('manage').disabled=$('check').disabled=$('detect').disabled=true
    }
  }
  saveSession()
  refreshCollection()
}

function renderRows() {
  $('closeSeries').disabled=!focused || focused.waiting
  const list=$('seriesRows')
  const scroll=list.scrollTop
  list.replaceChildren()
  for (const j of jobs) {
    const row=el(list,'div')
    row.className='seriesRow'+(focused===j?' active':'')
    const box=el(row,'input')
    box.type='checkbox'
    box.checked=j.checked
    box.setAttribute('aria-label',j.series.name)
    box.onchange=()=>{j.checked=box.checked;updateTotals();saveSession()}
    thumb(row,j.books[0]?.cover || j.series.chapters[0].pages[0])
    const info=el(row,'div')
    el(info,'strong',j.series.name).title=j.series.dir
    el(info,'small',j.series.chapters.length+' capítulos · '+bookCount(j.books.length)+' · '+j.config.format)
    const pending=j.groups.filter(g=>g.pending).length
    const status=j.error || (j.waiting ? j===analyzing?'Analizando…':'En espera' :
      [Volumes.validate(j.books),!j.analyzed?'Sin analizar':'',pending===1?'1 grupo por revisar':pending?pending+' grupos por revisar':'',...j.notes].filter(Boolean).join(' · '))
    if (status) el(info,'em',status)
    button(row,'Editar',()=>activate(j)).disabled=!!(j.waiting || j.error)
    const actions=el(row,'select')
    actions.setAttribute('aria-label','Acciones de '+j.series.name)
    for (const text of ['•••','Abrir carpeta',j.analyzed?'Reanalizar':'Analizar','Quitar']) el(actions,'option',text)
    actions.disabled=j===analyzing
    actions.options[2].disabled=j.waiting
    actions.onchange=()=>{
      const action=actions.selectedIndex
      actions.selectedIndex=0
      if (action===1) api.reveal(j.series.dir).then(error=>{if(error)alert(error)}).catch(error=>alert(error.message))
      if (action===3) return removeJob(j)
      if (action===2 && (!j.analyzed || confirm('¿Reiniciar la revisión de créditos de esta serie?'))) {
        if (focused===j) focused=null
        j.error=null
        j.analyzed=false
        j.waiting=true
        saveSession()
        analyzeNext()
        renderRows()
      }
    }
  }
  list.scrollTop=scroll
  updateTotals()
}
$('selectAll').onchange=()=>{
  for (const j of jobs) j.checked=$('selectAll').checked
  renderRows()
  saveSession()
}
$('changeRoot').onclick=async()=>{
  outputRoot=await api.destination() || outputRoot
  updateTotals()
}
collection.oncancel=e=>{if (!focused || focused.waiting) e.preventDefault()}
$('closeSeries').onclick=()=>{if (focused && !focused.waiting) collection.close()}

function inspectJob(j) {
  const {trash,groups:copies}=coverPlan(j.books,j.candidates,j.skip,j.config.dedup)
  const empty=j.books.flatMap(b=>b.chapters).find(c=>c.pages.every(f=>j.skip.has(f)||trash.has(f)))
  const error=Volumes.validate(j.books) || (empty && 'Capítulo vacío · '+empty.n)
  if (error) throw Error(j.series.name+' · '+error)
  const notes=[...j.notes]
  if (!j.analyzed) notes.push('Sin análisis automático')
  if (j.config.unassigned && Volumes.free(j.series.chapters,j.books).length) notes.push('Se omitirán capítulos sin asignar')
  if (j.groups.some(g=>g.pending)) notes.push('Se conservarán los créditos pendientes')
  if (copies.some(g=>(!g.automatic || !g.identical) && g.items.some(i=>g.book.decisions?.[i.file]===undefined))) notes.push('Hay duplicados por revisar')
  return {j,trash:[...trash],notes,counts:j.books.map(b=>pages(b).length)}
}
const transfer=$('exportProgress')
let stopRequested=false
let running
transfer.oncancel=e=>{if (exporting) e.preventDefault()}
api.progress((done,total)=>{
  if (!running) return
  const {start,counts}=running
  let left=done,index=0
  while (index<counts.length-1 && left>counts[index]) left-=counts[index++]
  $('meter').max=total
  $('meter').value=done
  const elapsed=Math.floor((Date.now()-start)/1000)
  $('estimate').textContent='Tomo '+(index+1)+' de '+counts.length+' · '+done+' / '+total+' páginas · '+elapsed+' s'+
    (done && elapsed?' · Quedan aprox. '+Math.ceil(elapsed*(total-done)/done)+' s en esta serie':'')
})

async function exportJobs(selection,batch) {
  if (exporting || !selection.length || selection.some(j=>!j || j.waiting || j.error)) return
  const results=$('results'), controls=$('controls')
  try {
    const tasks=selection.map(inspectJob)
    const warnings=tasks.filter(t=>t.notes.length).map(t=>t.j.series.name+' · '+t.notes.join(' · '))
    if (warnings.length && !confirm(warnings.join('\n')+'\n\n¿Continuar con la exportación?')) return
    const root=(batch && outputRoot) || await api.chooseRoot(batch?preferences:selection[0].config)
    if (!root) return
    if (batch) outputRoot=root
    updateTotals()
    exporting=true
    stopRequested=false
    results.replaceChildren()
    controls.replaceChildren()
    $('meter').hidden=false
    transfer.showModal()
    button(controls,'Minimizar',()=>api.minimize())
    const stop=button(controls,'Detener tras esta serie',()=>{
      stopRequested=true
      stop.disabled=true
      stop.textContent='Deteniendo al terminar…'
    })
    const completed=[],retry=[],used=new Set()
    for (const [i,{j,trash,counts}] of tasks.entries()) {
      const name=j.series.name
      if (stopRequested) {
        retry.push(j)
        el(results,'p',name+' · Sin procesar')
        continue
      }
      $('operation').textContent=(i+1)+' / '+tasks.length+' · '+name
      $('meter').removeAttribute('value')
      $('estimate').textContent='Preparando tomos…'
      running={counts,start:Date.now()}
      try {
        const key=name.toLowerCase()
        const out=await api.build(name,j.books,[...j.skip],j.config.format.toLowerCase(),{
          preferences:j.config,keepFolders:j.config.folders,trash,destination:root,copy:used.has(key)})
        if (!out) {
          stopRequested=true
          retry.push(j)
          el(results,'p',name+' · Cancelada')
        } else {
          used.add(key)
          used.add(out.split(/[\\/]/).at(-1).toLowerCase())
          completed.push(out)
          el(results,'p',name+' · '+bookCount(j.books.length)+' · '+out)
        }
      } catch (error) {
        retry.push(j)
        el(results,'p',name+' · '+error.message)
        if (!preferences.continueErrors) stopRequested=true
      }
    }
    running=null
    const message='Series exportadas · '+completed.length+' de '+tasks.length
    $('operation').textContent=message
    $('estimate').textContent=retry.length?retry.length+' pendientes':'Exportación finalizada'
    $('meter').hidden=true
    controls.replaceChildren()
    const folder=completed.length?(batch?root:completed[0]):null
    if (folder) button(controls,'Abrir carpeta',()=>api.reveal(folder))
    if (retry.length) button(controls,'Reintentar pendientes',()=>{transfer.close();exportJobs(retry,batch)})
    button(controls,'Cerrar',()=>transfer.close()).className='red'
    say(message)
    await api.finish(folder,message)
  } catch (error) { alert(error.message) }
  finally {
    exporting=false
    running=null
    analyzeNext()
  }
}

$('runBatch').onclick=()=>exportJobs(chosenJobs(),true)
$('export').onclick=()=>exportJobs([focused],false)
