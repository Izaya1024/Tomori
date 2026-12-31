const $=id=>document.getElementById(id)
const dialog=document.querySelector('dialog'),bar=document.querySelector('progress')
let series,books=[],groups=[],skip=new Set(),cuts={},covers={}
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
 if(parent.closest('#review') || (parent.parentElement===$('list')&&books.length<=4))loadPreview(img)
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
function draw(){
 const mode=$('mode').selectedIndex
 $('settings').hidden=mode!==0
 if(!series)return sample()
 const all=series.chapters
 const size=mode===1?1:mode===2?all.length:Number($('size').value)
 $('export').disabled=true
 if(!mode&&(!size||!$('size').checkValidity()||!+$('first').value||!$('first').checkValidity()))return say('Usa números enteros entre 1 y 9999.')
 books=[]
 $('list').replaceChildren()
 for(let i=0;i<all.length;){
  const start=i,end=(!mode&&cuts[i])||Math.min(all.length,i+size)
  const title=mode===1?'Capítulo '+all[i].n:mode===2?series.name:'Tomo '+(+ $('first').value+books.length)
  const chapters=all.slice(i,end),key=chapters.map(c=>c.n).join(',')
  const book={title,chapters,cover:covers[key]}
  books.push(book)
  const files=pages(book).filter(f=>!skip.has(f))
  const card=el($('list'),'article')
  if(book.cover||files.length)thumb(card,book.cover||files[0])
  const info=el(card,'div')
  el(info,'h2',title+'.'+$('format').value.toLowerCase())
  el(info,'p','Cap. '+chapters[0].n+(chapters.length>1?' – '+chapters.at(-1).n:'')+'　·　'+(files.length+Number(!!book.cover&&!files.includes(book.cover)))+' páginas')
  if(!mode){
   const label=el(info,'label','Hasta ')
   const sel=el(label,'select')
   for(let j=i;j<all.length;j++)sel.add(new Option('Capítulo '+all[j].n,j+1))
   sel.value=end
   sel.onchange=()=>{cuts[start]=+sel.value;draw()}
  }
  const details=el(info,'details')
  el(details,'summary','Ver '+chapters.length+' cap. incluidos')
  for(const c of chapters)el(details,'label','Capítulo '+c.n+' · '+c.pages.filter(f=>!skip.has(f)).length+' pág.')
  const actions=el(card,'aside-actions')
  el(actions,'button',book.cover?'Cambiar portada':'Elegir portada').onclick=async()=>{
   const file=await api.cover()
   if(file){skip.delete(file);covers[key]=file;draw()}
  }
  if(book.cover)el(actions,'button','Usar primera página').onclick=()=>{covers[key]=null;draw()}
  i=end
 }
 $('export').textContent='Exportar '+books.length+' '+$('format').value
 $('export').disabled=false
 updateSummary()
 say('Puedes cambiar la portada de cada tomo.')
}
$('start').onclick=$('open').onclick=()=>work(async()=>{
 const s=await api.scan()
 if(!s)return
 previews.clear()
 series=s;groups=[];skip.clear();cuts={};covers={}
 $('hero').hidden=true;$('detect').disabled=false;$('check').disabled=true
 const intro=$('intro')
 intro.replaceChildren()
 el(intro,'h1',s.name)
 el(intro,'p',s.chapters.length+' capítulos　/　'+pages(s).length+' páginas')
 const notes=s.ignored.map(d=>'Carpeta omitida: '+d)
 s.chapters.forEach(({n},i)=>{
  const last=parseInt(s.chapters[i-1]?.n)
  if(parseInt(n)>last+1)notes.push('Revisa el salto del capítulo '+s.chapters[i-1].n+' al '+n+'.')
 })
 el(intro,'p',notes.join(' ')).id='warning'
 draw()
 say('Buscando créditos y páginas repetidas…')
 try {
   groups = await api.analyze(s.chapters)
   skip = new Set(groups.filter(group => group.separate).flatMap(group => group.items.map(item => item.file)))
   draw()
   return $('summary').textContent + ' Se conservan los casos pendientes.'
 } catch (error) {
   $('summary').textContent = 'Análisis incompleto. Se conservan todas las páginas.'
   throw error
 }
})
for(const id of ['mode','size','first','format'])$(id).onchange=()=>{if(id==='size')cuts={};draw()}
$('export').onclick=()=>work(async()=>{
 if (groups.some(group => group.pending) && !confirm('Las páginas pendientes se conservarán. ¿Exportar de todas formas?')) return 'Puedes revisar los grupos antes de exportar.'
 const out=await api.build(series.name,books,[...skip],$('format').value.toLowerCase())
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
  const book=el(item,'div', ['Tomo','Capítulo','Serie'][mode])
  book.className='book'
  el(book,'strong',mode===2?'1':mode===1?i+1:first+i)
  el(book,'small','Tu portada')
  el(item,'figcaption',mode===2?'Serie completa':mode===1?'Capítulo '+(i+1):count===1?'Capítulo '+(i+1):'Capítulos '+(i*count+1)+' a '+((i+1)*count))
 }
}
sample()
for(const id of ['size','first'])$(id).oninput=()=>{if(!series)sample()}
