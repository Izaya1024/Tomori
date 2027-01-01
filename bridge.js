const {contextBridge,ipcRenderer,webUtils}=require('electron')
contextBridge.exposeInMainWorld('api',{
 pending:value=>ipcRenderer.send('pending',value),
 filePath:file=>webUtils.getPathForFile(file),
 ...Object.fromEntries(['initial','preferences','destination','saveSession','discard','resume','layout','clearLibrary','importFolder','scan','analyze','remember','zoom','cover','thumb','detect','build','cancel','preflight','space','report','reveal','finish','chooseRoot','minimize'].map(k=>[k,(...args)=>ipcRenderer.invoke(k,...args)])),
 analysis:fn=>ipcRenderer.on('analysis',(_,a,b)=>fn(a,b)),
 progress:fn=>ipcRenderer.on('progress',(_,a,b)=>fn(a,b))
})
