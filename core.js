const fs=require('node:fs'), p=require('node:path'), sharp=require('sharp'), yazl=require('yazl')
const {pipeline}=require('node:stream/promises')
const run=require('node:util').promisify(require('node:child_process').execFile)
const rar=p.join(process.env.ProgramFiles||'C:\\Program Files','WinRAR','Rar.exe')
sharp.cache(false)
const sort=(a,b)=>a.localeCompare(b,'es',{numeric:true})
function images(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).filter(f=>f.isFile()&&/\.(jpg|jpeg|png|webp|gif|tiff?|avif)$/i.test(f.name)).map(f=>p.join(dir,f.name)).sort(sort)
}
function scan(dir){
 const chapters=[],ignored=[]
 for(const d of fs.readdirSync(dir,{withFileTypes:true})){
  if(!d.isDirectory())continue
  const m=d.name.match(/(?:cap(?:[íi]tulo)?\.?|chapter|ch\.?)\s*#?\s*(\d+(?:[.,]\d+)?)/i)||d.name.match(/^(?:.*?#)?(\d+(?:[.,]\d+)?)/)
  const pages=images(p.join(dir,d.name))
  if(!m||!pages.length){ignored.push(d.name);continue}
  const n=m[1].replace(',','.').replace(/^0+(?=\d)/,'')
  if(chapters.some(c=>c.n===n))throw Error('Capítulo duplicado: '+n)
  chapters.push({n,pages})
 }
 chapters.sort((a,b)=>sort(a.n,b.n))
 if(!chapters.length)throw Object.assign(Error('Selecciona la carpeta de la serie que contiene las carpetas de capítulos.'),{code:'NO_CHAPTERS'})
 return {name:p.basename(dir),chapters,ignored}
}
async function fingerprint(file){
 const buf=await sharp(file).flatten({background:'white'}).resize(9,8,{fit:'fill'}).greyscale().raw().toBuffer()
 let bits=0n
 for(let i=0;i<72;i++)if(i%9!==8)bits=bits*2n+BigInt(buf[i]>buf[i+1])
 return {bits,buf}
}
function distance(a,b){
 let x=a.bits^b.bits,count=0
 while(x){x&=x-1n;count++}
 const delta=a.buf.reduce((sum,v,i)=>sum+Math.abs(v-b.buf[i]),0)/72
 return Math.max(count,Math.round(delta/3))
}
async function detect(files,dir,limit,progress){
 const refs=[]
 for(const f of images(dir))refs.push([f,await fingerprint(f)])
 if(!refs.length)throw Error('No hay referencias en esa carpeta.')
 const matches=[]
 for(const [i,file] of files.entries()){
  const hash=await fingerprint(file)
  let best=Infinity,ref
  for(const [r,h] of refs){const d=distance(hash,h);if(d<best){best=d;ref=r}}
  if(best<=limit)matches.push({file,ref,best})
  progress(i+1,files.length)
 }
 return matches
}
async function jpg(file,dest,quality=94){
 const img=sharp(file)
 if((await img.metadata()).format==='jpeg'){
  await img.resize(1,1).toBuffer()
  fs.copyFileSync(file,dest)
 }else await img.flatten({background:'white'}).jpeg({quality}).toFile(dest)
}
async function build(root,series,books,skip,format,progress,options={}){
 const trash = new Map(options.trash || [])
 const categories = new Set(['Portadas repetidas','Páginas duplicadas'])
 const error=require('./volumes').validate(books)
 if(error)throw Error(error)
 if(!['cbz','cbr'].includes(format))throw Error('Formato no válido')
 if(format==='cbr'&&!fs.existsSync(rar))throw Error('Instala WinRAR en Archivos de programa para crear CBR.')
 if(!series || p.basename(series)!==series || ['.','..'].includes(series))throw Error('Nombre de serie no válido.')
 const output=require('./output')
 const targetDir=p.join(root,series)
 if(options.overwrite && !output.canReplace(targetDir,books))throw Error('No se puede reemplazar una carpeta de origen.')
 const out=output.uniqueDirectory(root,series)
 let done=0,total=books.flatMap(b=>b.chapters).reduce((s,c)=>s+c.pages.length,0)
 try{
 for(const book of books){
  const dir=p.join(out,book.title)
  fs.mkdirSync(dir)
  const files=[]
  async function add(src,name){
   const dest=p.join(dir,name)
   fs.mkdirSync(p.dirname(dest),{recursive:true})
   await jpg(src,dest,options.quality)
   files.push(dest)
  }
  if(book.cover)await add(book.cover,p.join('Capítulo '+book.chapters[0].n,'0000.jpg'))
  for(const c of book.chapters){
   let i=0
   const folder='Capítulo '+c.n
   for(const src of c.pages){
    if(src===book.cover){progress(++done,total);continue}
    else if(skip.includes(src) || trash.has(src)){
     if (options.bin === false) { progress(++done,total); continue }
     const category = categories.has(trash.get(src)) ? trash.get(src) : 'Créditos'
     const dest=p.join(out,'Papelera',category,folder,p.basename(src))
     fs.mkdirSync(p.dirname(dest),{recursive:true})
     fs.copyFileSync(src,dest)
    }else await add(src,p.join(folder,String(++i).padStart(4,'0')+'.jpg'))
    progress(++done,total)
   }
   if(!i&&c.pages.includes(book.cover)&&c!==book.chapters[0])await add(book.cover,p.join(folder,'0001.jpg'))
   else if(!i&&!(book.cover&&c===book.chapters[0]))throw Error(folder+' quedaría vacío. Revisa los créditos.')
  }
  const target=dir+'.'+format
  await archive(dir,target,files,format)
  if (!options.keepFolders) {
   for (const file of files) fs.unlinkSync(file)
   for (const folder of new Set(files.map(file => p.dirname(file)))) fs.rmdirSync(folder)
   fs.rmdirSync(dir)
  }
 }
 return options.overwrite ? output.publish(out,targetDir,format) : out
 }catch(e){throw Error(e.message+' · Salida parcial: '+out)}
}
async function archive(dir,target,files,format){
  if(format==='cbz'){
   const z=new yazl.ZipFile()
   const writing=pipeline(z.outputStream,fs.createWriteStream(target))
   z.on('error',e=>z.outputStream.destroy(e))
   files.forEach(file=>z.addFile(file,p.relative(dir,file).split(p.sep).join('/'),{compress:false}))
   z.end()
   await writing
  }else{

   const list=p.resolve(dir,'orden.txt')
   const output=p.resolve(target+'.rar')
   fs.writeFileSync(list,files.map(f=>p.relative(dir,f)).join('\r\n'),'utf8')
   try{
    const opts={cwd:dir,windowsHide:true}
    await run(rar,['a','-cfg-','-scfl','-ds','-m0','-idq',output,'@orden.txt'],opts)
    await run(rar,['t','-idq',output],opts)
    fs.renameSync(output,target)
   }finally{fs.unlinkSync(list)}
  }
}
module.exports={scan,detect,build,archive}
