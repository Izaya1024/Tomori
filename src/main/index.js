const I18n = require('../shared/i18n')
const { app, BrowserWindow, dialog, shell, screen, Notification } = require('electron')
const path = require('node:path'),
  core = require('../services/core'),
  sharp = require('sharp')
const { restore } = require('../services/storage')
const Preferences = require('../shared/preferences')
const { windowIpc } = require('./ipc')
const entry = path.join(__dirname, '../renderer/index.html')
const { prepareProfile, openProfile, registerData } = require('./data')
if (!app.requestSingleInstanceLock()) app.quit()
else {
  const profile = prepareProfile()
  app
    .whenReady()
    .then(async () => {
      const smoke = process.argv.includes('--smoke-test')
      const store = openProfile(profile)
      if (!store) return app.quit()
      const prefs = store.settings()
      I18n.use(prefs.language)
      const layout = store.read('ventana', {}) || {}
      const bounds = { width: 1300, height: 840 }
      if (prefs.windowSize && Number.isInteger(layout.width) && Number.isInteger(layout.height)) {
        bounds.width = Math.max(930, layout.width)
        bounds.height = Math.max(680, layout.height)
      }
      if (
        prefs.position &&
        Number.isInteger(layout.x) &&
        Number.isInteger(layout.y) &&
        screen
          .getAllDisplays()
          .some(
            ({ workArea: r }) =>
              layout.x >= r.x &&
              layout.x < r.x + r.width - 80 &&
              layout.y >= r.y &&
              layout.y < r.y + r.height - 50,
          )
      ) {
        bounds.x = layout.x
        bounds.y = layout.y
      }
      const win = new BrowserWindow({
        icon: path.join(__dirname, '../../assets/icons/lantern.png'),
        show: !process.argv.includes('--smoke-test'),
        titleBarStyle: 'hidden',
        titleBarOverlay: { color: '#1f1e39', symbolColor: '#fff0d7', height: 59 },
        autoHideMenuBar: true,
        ...bounds,
        minWidth: 930,
        minHeight: 680,
        backgroundColor: '#1f1e39',
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          preload: path.join(__dirname, 'bridge.js'),
        },
      })
      const ipc = windowIpc(win, entry)
      require('./information')(ipc, store)
      let busy = false
      let controller
      let closeAfterCancel = false
      ipc.handle('cancel', () => controller?.abort())
      ipc.handle('space', async (_, dir) => {
        const { bavail, bsize } = await fs.promises.statfs(dir)
        return bavail * bsize
      })
      ipc.handle('report', async (_, text) => {
        const { filePath } = await dialog.showSaveDialog(win, {
          defaultPath: I18n.text('Informe Tomori.txt'),
          filters: [{ name: I18n.text('Texto'), extensions: ['txt'] }],
        })
        if (!filePath) return false
        await fs.promises.writeFile(filePath, text, 'utf8')
        return true
      })
      ipc.handle('preflight', async (_, books, skip, trash, config) => {
        controller = new AbortController()
        try {
          return await require('../services/preflight').preflight(
            books,
            skip,
            trash,
            Preferences.validate(config),
            controller.signal,
            progress,
          )
        } finally {
          controller = null
        }
      })
      let unsaved = false
      ipc.on('pending', (_, value) => {
        unsaved = Boolean(value)
      })
      let saveError = false
      if (!smoke && prefs.windowSize && layout.maximized) win.maximize()
      function saveLayout() {
        store.write('ventana', {
          ...win.getNormalBounds(),
          maximized: win.isMaximized(),
          compact: Boolean(layout.compact),
        })
      }
      const managing = registerData(
        ipc,
        win,
        profile,
        store,
        () => !busy && !controller && !saveError,
        saveLayout,
      )
      win.on('close', (event) => {
        if (managing()) return event.preventDefault()
        if (smoke) return
        if (busy) {
          event.preventDefault()
          if (
            !store.settings().confirmClose ||
            dialog.showMessageBoxSync(win, {
              message: I18n.text('¿Cancelar la exportación y cerrar Tomori?'),
              buttons: [I18n.text('Volver'), I18n.text('Cancelar y cerrar')],
            }) === 1
          ) {
            closeAfterCancel = true
            controller.abort()
          }
          return
        }
        const pending = win.webContents.isDestroyed() ? false : unsaved
        if (
          (saveError || pending) &&
          store.settings().confirmClose &&
          dialog.showMessageBoxSync(win, {
            message: saveError
              ? I18n.text('No se guardó la sesión. ¿Cerrar de todas formas?')
              : I18n.text('Hay cambios sin aplicar. ¿Cerrar de todas formas?'),
            buttons: [I18n.text('Volver'), I18n.text('Cerrar')],
          }) !== 1
        ) {
          event.preventDefault()
          return
        }
        try {
          saveLayout()
        } catch (error) {
          if (
            dialog.showMessageBoxSync(win, {
              message: I18n.text('No se pudo guardar la ventana. ¿Cerrar de todas formas?'),
              detail: error.message,
              buttons: [I18n.text('Volver'), I18n.text('Cerrar')],
            }) !== 1
          )
            event.preventDefault()
        }
      })
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      win.webContents.on('will-navigate', (e) => e.preventDefault())
      const progress = (a, b) => win.webContents.send('progress', a, b)
      const duplicates = require('../services/duplicates')
      const credits = require('../services/credits')
      const fs = require('node:fs')
      const readLibrary = () => store.read('credits-v1', {}) || {}
      ipc.handle('initial', () => {
        const session = store.session()
        return {
          prefs: store.settings(),
          compact: Boolean(layout.compact),
          session: session && session.name,
          references: Object.values(readLibrary()).filter(Boolean).length,
          protected: Object.values(readLibrary()).filter((v) => !v).length,
        }
      })
      ipc.handle('layout', (_, compact) => {
        layout.compact = compact
      })
      ipc.handle('preferences', (_, input) => {
        const values = Preferences.validate(input)
        if (
          values.destination === 'fixed' &&
          (!path.isAbsolute(values.directory) ||
            !fs.existsSync(values.directory) ||
            !fs.statSync(values.directory).isDirectory())
        )
          throw Error(I18n.text('Carpeta no disponible.'))
        store.write('preferencias', values)
        I18n.use(values.language)
        return values
      })
      ipc.handle('clearLibrary', () => store.write('credits-v1', {}))
      ipc.handle('destination', () => pick())
      ipc.handle('saveSession', (_, data) => {
        try {
          store.write('sesion', data)
          saveError = false
        } catch (error) {
          saveError = true
          throw error
        }
      })
      ipc.handle('discard', () => store.discard())
      ipc.handle('resume', async () => {
        const saved = store.session()
        if (!saved) throw Error(I18n.text('No hay sesión guardada.'))
        const items = []
        for (const entry of saved.items || [saved]) {
          const item = await recover(entry)
          if (!item) return
          items.push(item)
        }
        return { items, index: saved.index || 0 }
      })
      async function recover(saved) {
        let dir = saved.dir
        if (!fs.existsSync(dir))
          dir = await pick(false, undefined, I18n.text('Localiza la carpeta de ') + saved.name)
        if (!dir) return
        const series = { ...core.scan(dir), dir }
        if (
          series.name !== saved.name &&
          dialog.showMessageBoxSync(win, {
            message:
              I18n.text('La carpeta tiene otro nombre. ¿Recuperar aquí la edición de ') +
              saved.name +
              '?',
            buttons: [I18n.text('Cancelar'), I18n.text('Continuar')],
          }) !== 1
        )
          return
        const state = restore(saved, series, dir)
        if (
          state.missing.length &&
          dialog.showMessageBoxSync(win, {
            message:
              I18n.text('Faltan elementos: ') +
              state.missing.slice(0, 6).join(', ') +
              I18n.text('. ¿Continuar sin ellos?'),
            buttons: [I18n.text('Cancelar'), I18n.text('Continuar')],
          }) !== 1
        )
          return
        return { series, state }
      }
      ipc.handle('analyze', async (_, chapters, config) => {
        const pages = await credits.features(chapters, (a, b) =>
          win.webContents.send('analysis', a, b),
        )
        return {
          credits: config.credits
            ? credits.classify(pages, config.memory ? readLibrary() : {})
            : [],
          candidates: (await duplicates.duplicates(pages)).filter(
            (items) => config.interiors || items.every((i) => i.cover),
          ),
        }
      })
      ipc.handle('remember', (_, changes) => {
        const data = readLibrary()
        for (const [key, value] of Object.entries(changes)) {
          if (!/^[a-f0-9]{64}$/.test(key) || typeof value !== 'boolean')
            throw Error(I18n.text('Decisión no válida'))
          data[key] = value
        }
        store.write('credits-v1', data)
      })
      ipc.handle(
        'zoom',
        async (_, file) =>
          'data:image/jpeg;base64,' +
          (
            await sharp(file)
              .resize(1500, 1800, { fit: 'inside', withoutEnlargement: true })
              .jpeg()
              .toBuffer()
          ).toString('base64'),
      )
      async function pick(file = false, defaultPath, title) {
        const result = await dialog.showOpenDialog(
          win,
          file
            ? {
                properties: ['openFile'],
                filters: [
                  {
                    name: I18n.text('Portada'),
                    extensions: ['jpg', 'jpeg', 'webp', 'png', 'avif', 'gif', 'tif', 'tiff'],
                  },
                ],
              }
            : { properties: ['openDirectory'], defaultPath, title },
        )
        return result.filePaths[0]
      }
      ipc.handle('scan', async (_, paths) => {
        const last = store.read('rutas', {})
        if (!paths)
          paths = (
            await dialog.showOpenDialog(win, {
              title: I18n.text('Selecciona series o una carpeta que las contenga'),
              properties: ['openDirectory', 'multiSelections'],
              defaultPath: store.settings().lastFolder ? last.source : undefined,
            })
          ).filePaths
        if (!paths.length) return
        const result = require('../services/collection').discover(paths)
        if (result.items.length && store.settings().lastFolder)
          store.write('rutas', { ...last, source: path.dirname(paths[0]) })
        return result
      })
      ipc.handle('reveal', (_, dir) => {
        if (fs.statSync(dir).isDirectory()) return shell.openPath(dir)
      })
      ipc.handle('minimize', () => win.minimize())
      ipc.handle('finish', (_, dir, message) => {
        const settings = store.settings()
        if (settings.notify && Notification.isSupported())
          new Notification({ title: 'Tomori', body: message }).show()
        if (settings.openOutput && dir && fs.statSync(dir).isDirectory()) return shell.openPath(dir)
      })
      ipc.handle('importFolder', async () => {
        const dir = await pick()
        if (dir) return duplicates.importFolder(dir)
      })
      ipc.handle('cover', () => pick(true))
      ipc.handle(
        'thumb',
        async (_, file) =>
          'data:image/jpeg;base64,' +
          (await sharp(file).resize(260, 360, { fit: 'inside' }).jpeg().toBuffer()).toString(
            'base64',
          ),
      )
      ipc.handle('detect', async (_, files, limit) => {
        const dir = await pick()
        if (dir) return core.detect(files, dir, limit, progress)
      })
      ipc.handle('chooseRoot', async (_, input) => {
        const config = Preferences.validate(input)
        const last = store.read('rutas', {})
        const dir =
          config.destination === 'fixed'
            ? config.directory
            : config.destination === 'last'
              ? last.output
              : null
        return dir && fs.existsSync(dir)
          ? dir
          : pick(false, last.output, I18n.text('Destino de los tomos'))
      })
      ipc.handle('build', async (_, series, books, skip, format, options) => {
        const config = Preferences.validate(options.preferences)
        const last = store.read('rutas', {})
        const dir = options.destination
        if (!fs.statSync(dir).isDirectory()) throw Error(I18n.text('Destino no disponible.'))
        store.write('rutas', { ...last, output: dir })
        if (
          options.resume &&
          path.dirname(options.resume) === path.resolve(dir) &&
          fs.existsSync(options.resume)
        ) {
          series = path.basename(options.resume)
          options.copy = false
        }
        const target = path.join(dir, series)
        let overwrite = false
        if (
          !options.copy &&
          fs.existsSync(target) &&
          (config.conflict !== 'copy' || options.resume === target)
        ) {
          const safe = require('../services/output').canReplace(target, books)
          const continuing =
            options.resume === target &&
            books.every((b) => !fs.existsSync(path.join(target, b.title + '.' + format)))
          if ((config.conflict === 'replace' || continuing) && safe) overwrite = true
          else {
            const buttons = [I18n.text('Cancelar'), I18n.text('Crear copia numerada')]
            if (safe) buttons.push(I18n.text('Reemplazar con respaldo'))
            const choice = dialog.showMessageBoxSync(win, {
              message: I18n.text('Ya existe ') + target,
              detail: safe
                ? I18n.text(
                    'Solo se reemplazan archivos de tomo con el mismo nombre. Se conserva un respaldo.',
                  )
                : I18n.text('Se protegerá la carpeta de origen.'),
              buttons,
              cancelId: 0,
              defaultId: 1,
            })
            if (!choice) return
            overwrite = choice === 2
          }
        }
        controller = new AbortController()
        busy = true
        try {
          return await core.build(dir, series, books, skip, format, progress, {
            ...options,
            nameLanguage: I18n.names(store.settings()),
            quality: config.quality,
            bin: config.trash,
            overwrite,
            partial: true,
            full: store.settings().fullCheck,
            signal: controller.signal,
          })
        } finally {
          busy = false
          controller = null
          if (closeAfterCancel) setImmediate(() => win.close())
        }
      })
      if (process.argv.includes('--smoke-test')) {
        const timer = setTimeout(() => app.exit(2), 12000)
        win.webContents.once('did-finish-load', async () => {
          const ok = await win.webContents.executeJavaScript(
            "typeof draw==='function' && typeof exportJobs==='function' && !!window.api && !!document.getElementById('open').onclick && Array.from(document.querySelectorAll('img[src]')).every(img=>img.naturalWidth>0)",
          )
          clearTimeout(timer)
          app.exit(ok ? 0 : 1)
        })
      }
      store.session()
      readLibrary()
      store.read('rutas', {})
      if (!smoke && store.issues.size) {
        dialog.showMessageBoxSync(win, {
          message: I18n.text('No se pudieron cargar todos los datos.'),
          detail:
            I18n.text(
              'Se conservarán los archivos dañados y se usarán los valores recuperables. Revisa ',
            ) +
            [...store.issues].join(', ') +
            '.',
          buttons: [I18n.text('Continuar')],
        })
      }
      await win.loadFile(entry)
    })
    .catch((error) => {
      dialog.showErrorBox(I18n.text('No se pudo iniciar Tomori'), error.message)
      app.exit(1)
    })
}
app.on('window-all-closed', () => app.quit())
