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
 const s=scan(root),c=s.chapters[0],progress=()=>{}
 assert.equal(c.n,'182.1')
 assert.equal(c.pages.length,2)
 const matches=await detect(c.pages,refs,8,progress)
 assert.deepEqual(matches.map(m=>m.file),[p.join(src,'2.jpg')])
 for(const format of process.argv.includes('--rar')?['cbz','cbr']:['cbz']){
 const dest=await build(root,'Test',[{title:'Tomo 1',chapters:[c],cover}],[c.pages[0]],format,progress)
 const archive=fs.readFileSync(p.join(dest,'Tomo 1.'+format))
 assert(fs.existsSync(p.join(dest,'Papelera créditos','Capítulo 182.1','2.jpg')))
 const first=fs.readFileSync(p.join(dest,'Tomo 1','Capítulo 182.1','0000.jpg'))
 assert.equal((await sharp(first).metadata()).format,'jpeg')
 if(format==='cbz')assert(archive.indexOf(first)>0&&archive.indexOf(first)<archive.indexOf('Capítulo 182.1/0001.jpg'))
 else assert.equal(archive.subarray(0,4).toString(),'Rar!')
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
