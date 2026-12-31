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
