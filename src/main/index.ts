import { app, BrowserWindow, session, shell } from 'electron'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { initDb } from './db'
import { registerIpc } from './ipc'
import { attachResearchBrowser } from './browser'

function appIconPath(): string | undefined {
  return [
    join(app.getAppPath(), 'resources/icon.png'),
    join(__dirname, '../../resources/icon.png')
  ].find(p => existsSync(p))
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: 'Caddie',
    icon: appIconPath(),
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 20 },
    backgroundColor: '#f6f5f2',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  win.once('ready-to-show', () => win.show())

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  win.webContents.on('will-navigate', (event, url) => {
    const internal = devUrl ? url.startsWith(devUrl) : url.startsWith('file://')
    if (!internal) {
      event.preventDefault()
      if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    }
  })

  if (devUrl) void win.loadURL(devUrl)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
  attachResearchBrowser(win)
}

// Lets tests and multiple profiles use an isolated data directory.
if (process.env['WAYFINDER_USER_DATA']) app.setPath('userData', process.env['WAYFINDER_USER_DATA'])
// Renaming the app must not move existing trips, so keep the original folder.
else app.setPath('userData', join(app.getPath('appData'), 'my-vacation-assistant'))
app.setName('Caddie')

app.whenReady().then(() => {
  // Packaged builds get their icon from the app bundle; in dev set it explicitly so the Dock shows the right icon.
  if (process.platform === 'darwin' && !app.isPackaged) {
    const iconPath = appIconPath()
    if (iconPath) app.dock?.setIcon(iconPath)
  }
  // The app UI needs no device or OS permissions (camera, location, notifications...).
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, cb) => cb(false))
  initDb(join(app.getPath('userData'), 'wayfinder.db'))
  registerIpc()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
