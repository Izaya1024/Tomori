const {scan,detect,build}=require('./core')
const fs=require('node:fs'),p=require('node:path'),sharp=require('sharp'),assert=require('node:assert/strict')
async function test(){
 const root=fs.mkdtempSync(p.join(__dirname,'tomori-'))
 try{
 const src=p.join(root,'Capítulo 182.1 — Extra_abc'),refs=p.join(root,'refs')
 fs.mkdirSync(src);fs.mkdirSync(refs)
 const page=color=>sharp({create:{width:100,height:120,channels:3,background:color}})
 const cover=p.join(root,'cover.png')
 await page('red').png().toFile(cover)
 await page('white').webp().toFile(p.join(src,'10.webp'))
 await page('black').jpeg().toFile(p.join(src,'2.jpg'))
 await page('black').png().toFile(p.join(refs,'credit.png'))
 fs.writeFileSync(p.join(src,'ComicInfo.xml'),'')
 fs.writeFileSync(p.join(src,'.nomedia'),'')
 const folder = p.join(root,'Portadas')
 fs.mkdirSync(folder)
 for (const name of ['01.jpg','Tomo 1.png','Vol. 02.webp','Volumen 03.jpg','ignorar.xml']) fs.writeFileSync(p.join(folder,name),'')
 const imported = await require('./duplicates').importFolder(folder)
 assert.deepEqual(Object.keys(imported),['1','2','3'])
 assert.equal(imported[1].length,2)
 const {discover}=require('./collection')
 const parent=p.join(root,'Series')
 for (const name of ['Uno','Dos']) {
   const chapter=p.join(parent,name,'Capítulo 1')
   fs.mkdirSync(chapter,{recursive:true})
   fs.copyFileSync(cover,p.join(chapter,'1.png'))
 }
 const batch=discover([parent,p.join(parent,'Uno'),refs])
 assert.deepEqual(batch.items.map(item=>item.series.name).sort(),['Dos','Uno'])
 assert.deepEqual(batch.errors,[])
 const s=scan(root),c=s.chapters[0],progress=()=>{}
 assert.equal(c.n,'182.1')
 assert.equal(c.pages.length,2)
 const {preflight,gaps}=require('./preflight')
 assert.equal(gaps(c).length,1)
 assert.equal(gaps({pages:['portada.jpg','a01.png','b04.jpg']}).length,0)
 const config=require('./preferences').defaults
 const check=await preflight([{title:'Uno',chapters:[c],cover:p.join(root,'missing.jpg')}],[],[],config)
 assert.equal(check.estimates[0].converted,1)
 assert.equal(check.estimates[0].pages,2)
 assert.deepEqual(check.missing,['Uno'])
 assert.equal(check.errors.length,0)
 const broken=await preflight([{title:'Uno',chapters:[{n:'1',pages:[p.join(src,'ComicInfo.xml')]}]}],[],[],config)
 assert.equal(broken.errors.length,1)
 const matches=await detect(c.pages,refs,8,progress)
 assert.deepEqual(matches.map(m=>m.file),[p.join(src,'2.jpg')])
 for(const format of process.argv.includes('--rar')?['cbz','cbr']:['cbz']){
 const dest=await build(root,'Test',[{title:'Tomo 1',chapters:[c],cover}],[c.pages[0]],format,progress,{keepFolders:true})
 const archive=fs.readFileSync(p.join(dest,'Tomo 1.'+format))
 assert(fs.existsSync(p.join(dest,'Papelera','Créditos','Capítulo 182.1','2.jpg')))
 const first=fs.readFileSync(p.join(dest,'Tomo 1','Capítulo 182.1','0000.jpg'))
 assert.equal((await sharp(first).metadata()).format,'jpeg')
 if(format==='cbz')assert(archive.indexOf(first)>0&&archive.indexOf(first)<archive.indexOf('Capítulo 182.1/0001.jpg'))
 else assert.equal(archive.subarray(0,4).toString(),'Rar!')
 const pagePath = p.join(dest,'Tomo 1','Capítulo 182.1','0001.jpg')
 const decoded = await sharp(pagePath).raw().toBuffer({resolveWithObject:true})
 assert.equal((await sharp(pagePath).metadata()).format,'jpeg')
 assert.equal(decoded.info.width,100)
 assert.equal(decoded.info.height,120)
 const verify=require('./verify').verify
 const target=p.join(dest,'Tomo 1.'+format)
 const expected=[p.join(p.dirname(pagePath),'0000.jpg'),pagePath]
 await verify(target,p.dirname(p.dirname(pagePath)),expected,false)
 await assert.rejects(verify(target,p.dirname(p.dirname(pagePath)),[pagePath],false))
 const bad=p.join(root,'Dañado.'+format)
 const corrupt=Buffer.from(archive)
 corrupt[Math.floor(archive.length/2)]^=1
 fs.writeFileSync(bad,corrupt)
 await assert.rejects(verify(bad,p.dirname(p.dirname(pagePath)),expected))
 const multi=await build(root,'Descartes',[{title:'Uno',chapters:[c]},{title:'Dos',chapters:[{...c,n:'183'}]}],[c.pages[0]],format,progress)
 assert.equal(fs.readdirSync(p.join(multi,'Papelera','Créditos')).length,2)
 const abort=new AbortController()
 const pair=[{title:'Uno',chapters:[c]},{title:'Dos',chapters:[{...c,n:'183'}]}]
 const partial=await build(root,'Cancelar',pair,[],format,n=>{if(n===3)abort.abort()},{signal:abort.signal,partial:true})
 assert.deepEqual(partial.completed.map(b=>b.title),['Uno'])
 assert.deepEqual(fs.readdirSync(partial.out),['Uno.'+format])
 const kept=fs.readFileSync(p.join(partial.out,'Uno.'+format))
 await build(root,p.basename(partial.out),pair.slice(1),[],format,progress,{overwrite:true})
 assert.deepEqual(kept,fs.readFileSync(p.join(partial.out,'Uno.'+format)))
 assert.ok(fs.existsSync(p.join(partial.out,'Dos.'+format)))
 const original = fs.readFileSync(c.pages[0])
 const copy = await build(root,'Copia',[{title:'Tomo 1',chapters:[c]}],[],format,progress,{keepFolders:true,trash:[[c.pages[1],'Páginas duplicadas']]})
 assert.deepEqual(fs.readFileSync(p.join(copy,'Tomo 1','Capítulo 182.1','0001.jpg')),original)
 assert(fs.existsSync(p.join(copy,'Papelera','Páginas duplicadas','Capítulo 182.1','10.webp')))
 const only = await build(root,'Solo',[{title:'Tomo 1',chapters:[c]}],[],format,progress)
 assert.deepEqual(fs.readdirSync(only),['Tomo 1.' + format])
 console.log(format,'OK')
 }
 }finally{await fs.promises.rm(root,{recursive:true,force:true,maxRetries:3})}
}
test().catch(e=>{console.error(e);process.exitCode=1})

function testCreditGroups() {
 const { classify, signature } = require('./credits')
 const pixels = Buffer.from(Array.from({ length: 768 }, (_, i) => i % 256))
 const pages = ['1', '2', '3'].map(chapter => ({
  file: chapter + '/002.jpg', chapter, pixels, index: 1, remaining: 15, ratio: 1.6
 }))
 assert.equal(classify(pages)[0].separate, true)
 assert.equal(classify(pages.slice(0, 2))[0].pending, true)
 assert.deepEqual(classify(pages.map(page => ({ ...page, index: 0 }))), [])
 assert.deepEqual(classify(pages.map(page => ({ ...page, pixels: Buffer.alloc(768) }))), [])
 assert.equal(classify(pages, { [signature(pages[0])]: false })[0].separate, false)
 assert.equal(classify([pages[0]], { [signature(pages[0])]: true })[0].separate, true)
 assert.equal(classify(pages.map(page => ({ ...page, ratio: 0.7 })))[0].pending, true)
}
testCreditGroups()

function testVolumeEditor() {
 const volumes = require('./volumes')
 const all = Array.from({length:30}, (_, i) => ({n:String(i+1)}))
 const books = volumes.create(all,0,10,1)
 volumes.range(all,books,0,0,7)
 assert.deepEqual(books.map(b=>b.chapters.length),[8,12,10])
 assert.equal(books[1].chapters[0].n,'9')
 volumes.move(all,books,[all[1],all[4]],null)
 assert.deepEqual(volumes.free(all,books),[all[1],all[4]])
 volumes.move(all,books,[all[4],all[1]],books[2])
 assert.equal(books[2].chapters[0].n,'2')
 assert.equal(volumes.validate(books),'')
 for(const title of ['../escape','Tomo 1','CON','Papelera créditos','archivo.']) {
   assert(volumes.validate([...books,{title,chapters:[{n:'99'}]}]))
 }
 assert(volumes.validate(volumes.create(all,3,10,1)))
 assert.equal(volumes.create(all,1,10,1).length,30)
 assert.equal(volumes.create(all,2,10,1,'Serie')[0].chapters.length,30)
 assert(volumes.validate([...books,{title:'Extra',chapters:[all[0]]}]))
}
testVolumeEditor()

function testDuplicates() {
 const buildPlan = require('./cover-plan')
 const items = ['a','b','c','d'].map(file => ({file,hash:'igual',cover:true,width:20,height:30}))
 const books = [['a','b'],['c','d']].map(pages => ({chapters:[{pages}]}))
 const rejected = (candidates=items, enabled=true) => [...buildPlan(books,[candidates],new Set(),enabled).trash.keys()]
 assert.deepEqual(rejected(),['b','d'])
 assert.deepEqual(rejected(items,false),[])
 books[0].cover='otra.jpg'
 assert.deepEqual(rejected(),['a','b','d'])
 books[0].replace=false
 assert.deepEqual(rejected(),['b','d'])
 assert.deepEqual(rejected(items.map(item => ({...item,cover:false}))),[])
 assert.deepEqual(rejected(items.map(item => ({...item,hash:item.file}))),[])
 books[1].cover='d'
 assert.deepEqual(rejected(),['b','c'])
 books[0].decisions={b:false}
 assert.deepEqual(rejected(),['c'])
}
testDuplicates()


async function testPreferences() {
 const pref = require('./preferences')
 const {storage,restore} = require('./storage')
 const root = fs.mkdtempSync(p.join(__dirname,'prefs-test-'))
 try {
  const store = storage(root)
  const config = pref.validate({pattern:'{manga} - Tomo {numero:02} [{inicio}-{fin}]', quality:82})
  assert.equal(pref.title(config.pattern,'Serie',2,[{n:'9.5'},{n:'18'}]),'Serie - Tomo 02 [9.5-18]')
  assert.throws(()=>pref.validate({pattern:'../{numero}'}))
  assert.throws(()=>pref.validate({quality:101}))
  store.write('preferencias',config)
  store.write('preferencias',{...config,format:'CBR'})
  assert.equal(store.settings().format,'CBR')
  fs.writeFileSync(p.join(root,'preferencias.json'),'{')
  assert.deepEqual(store.settings(),config)
  const src=p.join(root,'fuente')
  fs.mkdirSync(src)
  const jpg=p.join(src,'1.jpg')
  const webp=p.join(src,'2.webp')
  const page=sharp({create:{width:200,height:200,channels:3,background:'#465acf'}})
  await page.clone().jpeg().toFile(jpg)
  await page.clone().webp().toFile(webp)
  const chapter={n:'1',pages:[jpg,webp]}
  const books=[{title:'Tomo 1',chapters:[chapter]}]
  const state={name:'Serie',dir:src,books:[{title:'Uno',chapters:['1'],cover:jpg}],preferences:config,skip:[webp]}
  store.write('sesion',state)
  const restored=restore(store.session(),{chapters:[chapter]},src)
  assert.equal(restored.books[0].chapters[0],chapter)
  assert.deepEqual(restored.skip,[webp])
  const session={name:'Dos series',index:1,items:[state,{...state,name:'Otra',dir:root,checked:false}]}
  store.write('sesion',session)
  assert.deepEqual(store.session(),session)
  store.discard()
  assert.equal(store.session(),null)
  const exportBooks = opts => build(root,'Serie',books,[jpg],'cbz',()=>{},opts)
  const out=await exportBooks({keepFolders:true,quality:82})
  assert.equal(p.basename(out),'Serie')
  assert.equal(p.basename(await exportBooks({bin:false})),'Serie (2)')
  assert(!fs.existsSync(p.join(root,'Serie (2)','Papelera')))
  const previous=fs.readFileSync(p.join(out,'Tomo 1.cbz'))
  assert.equal(await exportBooks({overwrite:true,quality:55}),out)
  assert.deepEqual(previous,fs.readFileSync(p.join(out,'Respaldo','Tomo 1.cbz')))
  assert(fs.existsSync(p.join(out,'Papelera (2)')))
  assert.notDeepEqual(previous,fs.readFileSync(p.join(out,'Tomo 1.cbz')))
  await assert.rejects(build(root,'fuente',books,[],'cbz',()=>{},{overwrite:true}))
  console.log('Preferencias, sesión y conflictos OK')
 } finally {await fs.promises.rm(root,{recursive:true,force:true,maxRetries:3})}
}
testPreferences().catch(error=>{console.error(error);process.exitCode=1})
