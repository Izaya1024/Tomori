const $=id=>document.getElementById(id)
const dialog=document.querySelector('dialog'),bar=document.querySelector('progress')
let series,books=[],groups=[],skip=new Set()
const say=s=>$('status').textContent=s
const pages=b=>b.chapters.flatMap(c=>c.pages)
function el(parent,type,text){
 const node=document.createElement(type)
 if(text!==undefined)node.textContent=text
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
 previews.get(file).then(url => img.src = url).catch(() => {
  previews.delete(file)
  img.alt = 'Sin vista previa'
 })
}
const observer=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){
  observer.unobserve(e.target)
  loadPreview(e.target)
 }
})
function thumb(parent,file){
 const img=el(parent,'img')
 img.dataset.file=file
 if(parent.closest('#review,#editor,#coverManager') || (parent.closest('#list')&&books.length<=4))loadPreview(img)
 else observer.observe(img)
}
api.progress((a,b)=>{bar.max=b;bar.value=a;say('Procesando páginas · '+a+' / '+b)})
async function work(fn){
 document.body.inert=true
 bar.hidden=false;bar.removeAttribute('value')
 say('Esperando selección…')
 try{say(await fn()||'Listo para continuar.')}
 catch(e){say(e.message)}
 finally{bar.hidden=true;document.body.inert=false}
}
$('start').onclick=$('open').onclick=()=>openSeries(false)
function openSeries(resume) {
 return work(async()=>{
 const saved = resume ? await api.resume() : null
 const s=resume ? saved?.series : await api.scan()
 if(!s)return
 if (!resume && (series || !$('recent').hidden) && !confirm('Al abrir otra serie perderás la edición actual. ¿Continuar?')) return series ? summaryText() : 'Sesión conservada.'
 const initial = !series && !resume ? {...preferences,mode:mode(),first:Number($('first').value),size:Number($('size').value),format:$('format').value,folders:$('folders').checked,dedup:$('dedup').checked,tolerance:+$('limit').value} : preferences
 applyDefaults(Preferences.validate(saved?.state.preferences || initial))
 loadingSession = true
 previews.clear()
 candidates=[];series=s;groups=[];skip.clear();historyEdits.length=0; regroup()
 $('hero').hidden=true;$('detect').disabled=false;$('check').disabled=true
 const intro=$('intro')
 intro.replaceChildren()
 el(intro,'h1',s.name)
 el(intro,'p',s.chapters.length+' capítulos　/　'+pages(s).length+' páginas')
 const notes=s.ignored.map(d=>'Carpeta omitida: '+d)
 s.chapters.forEach(({n},i)=>{
  const last=parseInt(s.chapters[i-1]?.n)
  if(config.gaps && parseInt(n)>last+1)notes.push('Revisa el salto del capítulo '+s.chapters[i-1].n+' al '+n+'.')
 })
 el(intro,'p',notes.join(' ')).id='warning'
 draw()
 say('Buscando créditos y páginas repetidas…')
 try {
   const analysis = await api.analyze(s.chapters,config)
   candidates = analysis.candidates
   groups = analysis.credits
   skip = new Set(groups.filter(group => group.separate).flatMap(group => group.items.map(item => item.file)))
   if (saved) loadSession(saved.state)
   loadingSession = false
   draw()
   return Volumes.validate(books) || summaryText()
 } catch (error) {
   loadingSession = false
   if (saved) loadSession(saved.state)
   draw()
   $('summary').textContent = 'Análisis incompleto. Revisa la selección.'
   throw error
 }
})
}
$('export').onclick=()=>work(async()=>{
 if (config.unassigned && Volumes.free(series.chapters,books).length && !confirm('Los capítulos sin asignar quedarán fuera. ¿Continuar?')) return summaryText()
 if (groups.some(group => group.pending) && !confirm('Las páginas pendientes se conservarán. ¿Exportar de todas formas?')) return 'Puedes revisar los grupos antes de exportar.'
 const out=await api.build(series.name,books,[...skip],$('format').value.toLowerCase(),{preferences:config,keepFolders:$('folders').checked,trash:[...plan.trash]})
 if(out)return 'Exportación lista en '+out
})


function sample(){
 const shelf=$('shelf')
 shelf.replaceChildren()
 const mode=$('mode').selectedIndex
 const count=Math.max(1,Math.min(9999,Math.floor(+$('size').value)))
 const first=Math.max(1,Math.min(9999,Math.floor(+$('first').value)))
 for(let i=0;i<(mode===2?1:3);i++){
  const item=el(shelf,'figure')
  const book=el(item,'div', ['Tomo','Capítulo','Serie','Tomo'][mode])
  book.className='book'
  el(book,'strong',mode===2?'1':mode===1?i+1:first+i)
  el(book,'small','Tu portada')
  el(item,'figcaption',mode===2?'Serie completa':mode===1?'Capítulo '+(i+1):mode===3?'Sin asignar':count===1?'Capítulo '+(i+1):'Capítulos '+(i*count+1)+' a '+((i+1)*count))
 }
}
sample()
for(const id of ['size','first'])$(id).oninput=()=>{if(!series)sample()}
