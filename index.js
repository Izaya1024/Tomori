const {app,BrowserWindow,dialog,ipcMain,shell}=require('electron')
const path=require('node:path'),core=require('./core'),sharp=require('sharp')
const { storage, restore } = require('./storage')
const Preferences = require('./preferences')
const { screen, Notification } = require('electron')
app.whenReady().then(()=>{
 const smoke = process.argv.includes('--smoke-test')
 const store = storage(app.getPath('userData'))
 const prefs = store.settings()
 const layout = store.read('ventana',{}) || {}
 const bounds = {width:1300,height:840}
 if (prefs.windowSize && Number.isInteger(layout.width) && Number.isInteger(layout.height)) {
   bounds.width = Math.max(930,layout.width)
   bounds.height = Math.max(680,layout.height)
 }
 if (prefs.position && Number.isInteger(layout.x) && Number.isInteger(layout.y) &&
     screen.getAllDisplays().some(({workArea:r}) => layout.x >= r.x && layout.x < r.x+r.width-80 && layout.y >= r.y && layout.y < r.y+r.height-50)) {
   bounds.x = layout.x
   bounds.y = layout.y
 }
 const win=new BrowserWindow({icon:path.join(__dirname,'lantern.png'),show:!process.argv.includes('--smoke-test'),titleBarStyle:'hidden',titleBarOverlay:{color:'#1f1e39',symbolColor:'#fff0d7',height:59},autoHideMenuBar:true,...bounds,minWidth:930,minHeight:680,backgroundColor:'#1f1e39',webPreferences:{preload:path.join(__dirname,'bridge.js')}})
 let busy = false
 let controller
 let closeAfterCancel=false
 ipcMain.handle('cancel',()=>controller?.abort())
 ipcMain.handle('space',async(_,dir)=>{
   const {bavail,bsize}=await fs.promises.statfs(dir)
   return bavail*bsize
 })
 ipcMain.handle('report',async(_,text)=>{
   const {filePath}=await dialog.showSaveDialog(win,{defaultPath:'Informe Tomori.txt',filters:[{name:'Texto',extensions:['txt']}]})
   if (!filePath) return false
   await fs.promises.writeFile(filePath,text,'utf8')
   return true
 })
 ipcMain.handle('preflight',async(_,books,skip,trash,config)=>{
   controller=new AbortController()
   try {
     return await require('./preflight').preflight(books,skip,trash,Preferences.validate(config),controller.signal,progress)
   } finally {controller=null}
 })
 let unsaved = false
 ipcMain.on('pending',(_,value)=>{unsaved=Boolean(value)})
 let saveError = false
 if (!smoke && prefs.windowSize && layout.maximized) win.maximize()
 win.on('close',event => {
   if (smoke) return
   if (busy) {
     event.preventDefault()
     if (!store.settings().confirmClose || dialog.showMessageBoxSync(win,{message:'¿Cancelar la exportación y cerrar Tomori?',buttons:['Volver','Cancelar y cerrar']})===1) {
       closeAfterCancel=true
       controller.abort()
     }
     return
   }
   const pending = win.webContents.isDestroyed() ? false : unsaved
   if ((saveError || pending) && store.settings().confirmClose &&
       dialog.showMessageBoxSync(win,{message:saveError?'No se guardó la sesión. ¿Cerrar de todas formas?':'Hay cambios sin aplicar. ¿Cerrar de todas formas?',buttons:['Volver','Cerrar']}) !== 1) {
     event.preventDefault()
     return
   }
   store.write('ventana',{...win.getNormalBounds(),maximized:win.isMaximized(),compact:layout.compact})
 })
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 const progress=(a,b)=>win.webContents.send('progress',a,b)
 const duplicates = require('./duplicates')
 const credits = require('./credits')
 const fs = require('node:fs')
 const library = path.join(app.getPath('userData'), 'credits-v1.json')
 const readLibrary = () => store.read('credits-v1',{}) || {}
 ipcMain.handle('initial', () => {
   const session = store.session()
   return { prefs:store.settings(), compact:layout.compact, session:session && session.name,
     references:Object.values(readLibrary()).filter(Boolean).length, protected:Object.values(readLibrary()).filter(v=>!v).length }
 })
 ipcMain.handle('layout',(_,compact)=>{ layout.compact=compact })
 ipcMain.handle('preferences',(_,input)=>{
   const values = Preferences.validate(input)
   if (values.destination==='fixed' && (!path.isAbsolute(values.directory) || !fs.existsSync(values.directory) || !fs.statSync(values.directory).isDirectory())) throw Error('Carpeta no disponible.')
   store.write('preferencias',values)
   return values
 })
 ipcMain.handle('clearLibrary',()=>store.write('credits-v1',{}))
 ipcMain.handle('destination',()=>pick())
 ipcMain.handle('saveSession',(_,data)=>{
   try { store.write('sesion',data); saveError=false }
   catch (error) { saveError=true; throw error }
 })
 ipcMain.handle('discard',()=>store.discard())
 ipcMain.handle('resume',async()=>{
   const saved = store.session()
   if (!saved) throw Error('No hay sesión guardada.')
   const items = []
   for (const entry of saved.items || [saved]) {
     const item = await recover(entry)
     if (!item) return
     items.push(item)
   }
   return {items,index:saved.index || 0}
 })
 async function recover(saved) {
   let dir = saved.dir
   if (!fs.existsSync(dir)) dir = await pick(false,undefined,'Localiza la carpeta de '+saved.name)
   if (!dir) return
   const series = {...core.scan(dir),dir}
   if (series.name!==saved.name && dialog.showMessageBoxSync(win,{message:'La carpeta tiene otro nombre. ¿Recuperar aquí la edición de '+saved.name+'?',buttons:['Cancelar','Continuar']})!==1) return
   const state=restore(saved,series,dir)
   if (state.missing.length && dialog.showMessageBoxSync(win,{message:'Faltan elementos: '+state.missing.slice(0,6).join(', ')+'. ¿Continuar sin ellos?',buttons:['Cancelar','Continuar']})!==1) return
   return {series,state}
 }
 ipcMain.handle('analyze', async (_, chapters, config) => {
   const pages = await credits.features(chapters, (a,b)=>win.webContents.send('analysis',a,b))
   return { credits: config.credits ? credits.classify(pages, config.memory ? readLibrary() : {}) : [], candidates: (await duplicates.duplicates(pages)).filter(items=>config.interiors || items.every(i=>i.cover)) }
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
 async function pick(file=false,defaultPath,title){
  const result=await dialog.showOpenDialog(win,file?{properties:['openFile'],filters:[{name:'Portada',extensions:['jpg','jpeg','webp','png','avif','gif','tif','tiff']}]}:{properties:['openDirectory'],defaultPath,title})
  return result.filePaths[0]
 }
 ipcMain.handle('scan',async(_,paths)=>{
   const last = store.read('rutas',{})
   if (!paths) paths = (await dialog.showOpenDialog(win,{
     title:'Selecciona series o una carpeta que las contenga',
     properties:['openDirectory','multiSelections'],
     defaultPath:store.settings().lastFolder ? last.source : undefined
   })).filePaths
   if (!paths.length) return
   const result = require('./collection').discover(paths)
   if (result.items.length && store.settings().lastFolder) store.write('rutas',{...last,source:path.dirname(paths[0])})
   return result
 })
 ipcMain.handle('reveal',(_,dir)=>{
   if (fs.statSync(dir).isDirectory()) return shell.openPath(dir)
 })
 ipcMain.handle('minimize',()=>win.minimize())
 ipcMain.handle('finish',(_,dir,message)=>{
   const settings = store.settings()
   if (settings.notify && Notification.isSupported()) new Notification({title:'Tomori',body:message}).show()
   if (settings.openOutput && dir) return shell.openPath(dir)
 })
 ipcMain.handle('importFolder', async () => { const dir = await pick(); if (dir) return duplicates.importFolder(dir) })
 ipcMain.handle('cover',()=>pick(true))
 ipcMain.handle('thumb',async(_,file)=>'data:image/jpeg;base64,'+(await sharp(file).resize(260,360,{fit:'inside'}).jpeg().toBuffer()).toString('base64'))
 ipcMain.handle('detect',async(_,files,limit)=>{const dir=await pick();if(dir)return core.detect(files,dir,limit,progress)})
 ipcMain.handle('chooseRoot',async(_,input)=>{
  const config=Preferences.validate(input)
  const last=store.read('rutas',{})
  const dir=config.destination==='fixed'?config.directory:config.destination==='last'?last.output:null
  return dir && fs.existsSync(dir)?dir:pick(false,last.output,'Destino de los tomos')
 })
 ipcMain.handle('build',async(_, series, books, skip, format, options)=>{
  const config=Preferences.validate(options.preferences)
  const last=store.read('rutas',{})
  const dir=options.destination
  if (!fs.statSync(dir).isDirectory()) throw Error('Destino no disponible.')
  store.write('rutas',{...last,output:dir})
  if (options.resume && path.dirname(options.resume)===path.resolve(dir) && fs.existsSync(options.resume)) {
    series=path.basename(options.resume)
    options.copy=false
  }
  const target=path.join(dir,series)
  let overwrite=false
  if(!options.copy && fs.existsSync(target) && (config.conflict!=='copy' || options.resume===target)){
    const safe=require('./output').canReplace(target,books)
    const continuing=options.resume===target && books.every(b=>!fs.existsSync(path.join(target,b.title+'.'+format)))
    if((config.conflict==='replace' || continuing) && safe) overwrite=true
    else {
      const buttons=['Cancelar','Crear copia numerada']
      if(safe) buttons.push('Reemplazar con respaldo')
      const choice=dialog.showMessageBoxSync(win,{message:'Ya existe '+target,detail:safe?'Solo se reemplazan archivos de tomo con el mismo nombre. Se conserva un respaldo.':'Se protegerá la carpeta de origen.',buttons,cancelId:0,defaultId:1})
      if(!choice)return
      overwrite=choice===2
    }
  }
  controller=new AbortController()
  busy=true
  try {
    return await core.build(dir,series,books,skip,format,progress,{
      ...options,quality:config.quality,bin:config.trash,overwrite,
      partial:true,full:store.settings().fullCheck,signal:controller.signal
    })
  } finally {
    busy=false
    controller=null
    if (closeAfterCancel) setImmediate(()=>win.close())
  }
 })
 if(process.argv.includes('--smoke-test')){
  const timer=setTimeout(()=>app.exit(2),12000)
  win.webContents.once('did-finish-load',async()=>{
   const ok=await win.webContents.executeJavaScript("typeof draw==='function' && !!window.api && !!document.getElementById('open')")
   clearTimeout(timer)
   app.exit(ok?0:1)
  })
 }
 win.loadFile(path.join(__dirname,'index.html'))
})
app.on('window-all-closed',()=>app.quit())

