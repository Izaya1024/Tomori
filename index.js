const {app,BrowserWindow,dialog,ipcMain,shell}=require('electron')
const path=require('node:path'),core=require('./core'),sharp=require('sharp')
app.whenReady().then(()=>{
 const win=new BrowserWindow({icon:path.join(__dirname,'lantern.png'),show:!process.argv.includes('--smoke-test'),titleBarStyle:'hidden',titleBarOverlay:{color:'#1f1e39',symbolColor:'#fff0d7',height:59},autoHideMenuBar:true,width:1300,height:840,minWidth:930,minHeight:680,backgroundColor:'#1f1e39',webPreferences:{preload:path.join(__dirname,'bridge.js')}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 const progress=(a,b)=>win.webContents.send('progress',a,b)
 const duplicates = require('./duplicates')
 const credits = require('./credits')
 const fs = require('node:fs')
 const library = path.join(app.getPath('userData'), 'credits-v1.json')
 const readLibrary = () => fs.existsSync(library) ? JSON.parse(fs.readFileSync(library, 'utf8')) : {}
 ipcMain.handle('analyze', async (_, chapters) => {
   const pages = await credits.features(chapters, progress)
   return { credits: credits.classify(pages, readLibrary()), candidates: await duplicates.duplicates(pages) }
 })
 ipcMain.handle('remember', (_, changes) => {
   const data = readLibrary()
   for (const [key, value] of Object.entries(changes)) {
     if (!/^[a-f0-9]{64}$/.test(key) || typeof value !== 'boolean') throw Error('Decisión no válida')
     data[key] = value
   }
   fs.writeFileSync(library + '.tmp', JSON.stringify(data))
   fs.renameSync(library + '.tmp', library)
 })
 ipcMain.handle('zoom', async (_, file) => 'data:image/jpeg;base64,' +
   (await sharp(file).resize(1500, 1800, { fit: 'inside', withoutEnlargement: true }).jpeg().toBuffer()).toString('base64'))
 async function pick(file=false){
  const result=await dialog.showOpenDialog(win,file?{properties:['openFile'],filters:[{name:'Portada',extensions:['jpg','jpeg','webp','png','avif','gif','tif','tiff']}]}:{properties:['openDirectory']})
  return result.filePaths[0]
 }
 ipcMain.handle('scan',async()=>{const dir=await pick();if(dir)return core.scan(dir)})
 ipcMain.handle('importFolder', async () => { const dir = await pick(); if (dir) return duplicates.importFolder(dir) })
 ipcMain.handle('cover',()=>pick(true))
 ipcMain.handle('thumb',async(_,file)=>'data:image/jpeg;base64,'+(await sharp(file).resize(260,360,{fit:'inside'}).jpeg().toBuffer()).toString('base64'))
 ipcMain.handle('detect',async(_,files,limit)=>{const dir=await pick();if(dir)return core.detect(files,dir,limit,progress)})
 ipcMain.handle('build',async(_, series, books, skip, format, options)=>{
  const dir=await pick()
  if(dir){const out=await core.build(dir,series,books,skip,format,progress,options);await shell.openPath(out);return out}
 })
 if(process.argv.includes('--smoke-test')){
  const timer=setTimeout(()=>app.exit(2),12000)
  win.webContents.once('did-finish-load',async()=>{
   const ok=await win.webContents.executeJavaScript("typeof draw==='function' && !!window.api && !!document.getElementById('open')")
   clearTimeout(timer)
   app.exit(ok?0:1)
  })
 }
 win.loadFile('index.html')
})
app.on('window-all-closed',()=>app.quit())
