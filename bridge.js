const {contextBridge,ipcRenderer,webUtils}=require('electron')
contextBridge.exposeInMainWorld('api',{
 filePath:file=>webUtils.getPathForFile(file),
 ...Object.fromEntries(['importFolder','scan','analyze','remember','zoom','cover','thumb','detect','build'].map(k=>[k,(...args)=>ipcRenderer.invoke(k,...args)])),
 progress:fn=>ipcRenderer.on('progress',(_,a,b)=>fn(a,b))
})
