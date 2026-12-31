const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('api',{
 ...Object.fromEntries(['scan','analyze','remember','zoom','cover','thumb','detect','build'].map(k=>[k,(...args)=>ipcRenderer.invoke(k,...args)])),
 progress:fn=>ipcRenderer.on('progress',(_,a,b)=>fn(a,b))
})
