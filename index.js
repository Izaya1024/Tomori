const {app,BrowserWindow,dialog,ipcMain,shell}=require('electron')
const path=require('node:path'),core=require('./core'),sharp=require('sharp')
app.whenReady().then(()=>{
 const win=new BrowserWindow({show:!process.argv.includes('--smoke-test'),titleBarStyle:'hidden',titleBarOverlay:{color:'#191d35',symbolColor:'#fff0d7',height:47},autoHideMenuBar:true,width:1200,height:840,minWidth:930,minHeight:680,backgroundColor:'#f7f3e9',webPreferences:{preload:path.join(__dirname,'bridge.js')}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 const progress=(a,b)=>win.webContents.send('progress',a,b)
 async function pick(file=false){
  const result=await dialog.showOpenDialog(win,file?{properties:['openFile'],filters:[{name:'Portada',extensions:['jpg','jpeg','webp','png','avif','gif','tif','tiff']}]}:{properties:['openDirectory']})
  return result.filePaths[0]
 }
 ipcMain.handle('scan',async()=>{const dir=await pick();if(dir)return core.scan(dir)})
 ipcMain.handle('cover',()=>pick(true))
 ipcMain.handle('thumb',async(_,file)=>'data:image/jpeg;base64,'+(await sharp(file).resize(260,360,{fit:'inside'}).jpeg().toBuffer()).toString('base64'))
 ipcMain.handle('detect',async(_,files,limit)=>{const dir=await pick();if(dir)return core.detect(files,dir,limit,progress)})
 ipcMain.handle('build',async(_, ...args)=>{
  const dir=await pick()
  if(dir){const out=await core.build(dir,...args,progress);await shell.openPath(out);return out}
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
