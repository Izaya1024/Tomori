const I18n = require('../shared/i18n')
const { ipcMain } = require('electron')
const { pathToFileURL } = require('node:url')

function windowIpc(win, entry) {
  const origin = pathToFileURL(entry).href
  function guard(handler) {
    return (event, ...args) => {
      const frame = event.senderFrame
      if (
        !frame ||
        event.sender !== win.webContents ||
        frame !== win.webContents.mainFrame ||
        frame.url !== origin
      ) {
        throw Error(I18n.text('Solicitud ajena a la ventana de Tomori.'))
      }
      return handler(event, ...args)
    }
  }
  return {
    handle: (name, handler) => ipcMain.handle(name, guard(handler)),
    on: (name, handler) => ipcMain.on(name, guard(handler)),
  }
}
module.exports = { windowIpc }
