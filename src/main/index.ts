import { existsSync } from 'fs'
import { join, normalize } from 'path'
import { pathToFileURL } from 'url'
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  net,
  powerMonitor,
  protocol,
  screen,
  Tray
} from 'electron'
import { CONFIG } from '../shared/config'
import {
  DEFAULT_SETTINGS,
  IPC_CHANNELS,
  type AppSettings,
  type BehaviourCommand,
  type CatSize,
  type Liveliness
} from '../shared/types'
import { loadSettings, saveSettings } from './settings'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'pet-asset',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true
    }
  }
])

let mainWindow: BrowserWindow | null = null
let previewWindow: BrowserWindow | null = null
let tray: Tray | null = null
let cursorTimer: ReturnType<typeof setInterval> | null = null
let settings: AppSettings = { ...DEFAULT_SETTINGS }
let settingsPath = ''

function openPreviewWindow(): void {
  if (previewWindow && !previewWindow.isDestroyed()) {
    previewWindow.focus()
    return
  }

  previewWindow = new BrowserWindow({
    width: 920,
    height: 700,
    title: 'Stella & Stufu — Animation Preview',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  previewWindow.on('closed', () => {
    previewWindow = null
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void previewWindow.loadURL(`${process.env.ELECTRON_RENDERER_URL}/preview.html`)
  } else {
    void previewWindow.loadFile(join(__dirname, '../renderer/preview.html'))
  }
}

function sendSettings(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.webContents.send(IPC_CHANNELS.settings, settings)
}

function sendCommand(cmd: BehaviourCommand): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.webContents.send(IPC_CHANNELS.command, cmd)
}

function updateSettings(patch: Partial<AppSettings>): void {
  settings = { ...settings, ...patch }
  saveSettings(settingsPath, settings)
  sendSettings()
  if ('paused' in patch && mainWindow) {
    if (settings.paused) {
      stopCursorFeed()
    } else {
      startCursorFeed(mainWindow)
    }
  }
  if ('startAtLogin' in patch) {
    app.setLoginItemSettings({ openAtLogin: settings.startAtLogin })
  }
  rebuildTrayMenu()
}

function createOverlayWindow(): BrowserWindow {
  const workArea = screen.getPrimaryDisplay().workArea

  const win = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
    ...(process.platform === 'darwin' ? { type: 'panel' as const } : {}),
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    acceptFirstMouse: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  win.setAlwaysOnTop(true, 'screen-saver')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  win.setIgnoreMouseEvents(true)

  win.once('ready-to-show', () => {
    win.showInactive()
  })

  win.webContents.on('did-finish-load', () => {
    sendSettings()
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

const SOLO_BEHAVIOURS = [
  'idle',
  'walk',
  'run',
  'jump',
  'groom',
  'loaf',
  'sleep',
  'stretch',
  'petted'
] as const

const PAIR_BEHAVIOURS: { id: string; label: string }[] = [
  { id: 'mirror', label: 'Mirror' },
  { id: 'copycat', label: 'Copycat' },
  { id: 'cuddle', label: 'Cuddle' },
  { id: 'slapFight', label: 'Slap fight' },
  { id: 'driveByBap', label: 'Drive-by bap' },
  { id: 'chase', label: 'Chase' },
  { id: 'pounce', label: 'Pounce' },
  { id: 'greet', label: 'Greet' },
  { id: 'follow', label: 'Follow' }
]

function rebuildTrayMenu(): void {
  if (!tray) return

  const sizeItem = (size: CatSize, label: string): Electron.MenuItemConstructorOptions => ({
    label,
    type: 'radio',
    checked: settings.size === size,
    click: () => updateSettings({ size })
  })

  const livelinessItem = (
    liveliness: Liveliness,
    label: string
  ): Electron.MenuItemConstructorOptions => ({
    label,
    type: 'radio',
    checked: settings.liveliness === liveliness,
    click: () => updateSettings({ liveliness })
  })

  const soloSubmenu = (
    target: 'stella' | 'stufu'
  ): Electron.MenuItemConstructorOptions[] =>
    SOLO_BEHAVIOURS.map((behaviour) => ({
      label: behaviour.charAt(0).toUpperCase() + behaviour.slice(1),
      click: () => sendCommand({ target, behaviour })
    }))

  const menu = Menu.buildFromTemplate([
    {
      label: 'Show Stella',
      type: 'checkbox',
      checked: settings.showStella,
      click: (item) => updateSettings({ showStella: item.checked })
    },
    {
      label: 'Show Stufu',
      type: 'checkbox',
      checked: settings.showStufu,
      click: (item) => updateSettings({ showStufu: item.checked })
    },
    { type: 'separator' },
    {
      label: 'Size',
      submenu: [sizeItem('small', 'Small'), sizeItem('medium', 'Medium'), sizeItem('large', 'Large')]
    },
    {
      label: 'Liveliness',
      submenu: [
        livelinessItem('calm', 'Calm'),
        livelinessItem('normal', 'Normal'),
        livelinessItem('lively', 'Lively')
      ]
    },
    {
      label: 'Pause',
      type: 'checkbox',
      checked: settings.paused,
      click: (item) => updateSettings({ paused: item.checked })
    },
    { type: 'separator' },
    {
      label: 'Play a behaviour now',
      submenu: [
        {
          label: 'Pair',
          submenu: PAIR_BEHAVIOURS.map((b) => ({
            label: b.label,
            click: () => sendCommand({ target: 'pair', behaviour: b.id })
          }))
        },
        { label: 'Stella (solo)', submenu: soloSubmenu('stella') },
        { label: 'Stufu (solo)', submenu: soloSubmenu('stufu') }
      ]
    },
    {
      label: 'Animation preview',
      click: () => openPreviewWindow()
    },
    {
      label: 'Debug overlay',
      type: 'checkbox',
      checked: settings.debugOverlay,
      click: (item) => updateSettings({ debugOverlay: item.checked })
    },
    {
      label: 'Start at login',
      type: 'checkbox',
      checked: settings.startAtLogin,
      click: (item) => updateSettings({ startAtLogin: item.checked })
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.quit()
      }
    }
  ])

  tray.setContextMenu(menu)
}

function createWindowsTrayIcon(): Electron.NativeImage {
  // 16x16 simple cat face icon in BGRA format so the Windows tray icon is visible.
  const size = 16
  const buf = Buffer.alloc(size * size * 4, 0)
  const setPx = (x: number, y: number, r: number, g: number, b: number, a = 255): void => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    buf[i] = b
    buf[i + 1] = g
    buf[i + 2] = r
    buf[i + 3] = a
  }
  // Ears
  for (let y = 2; y <= 5; y++) {
    for (let x = 2; x <= 5 - (y - 2); x++) setPx(x, y, 235, 195, 145)
    for (let x = 10 + (y - 2); x <= 13; x++) setPx(x, y, 235, 195, 145)
  }
  // Head
  for (let y = 5; y <= 13; y++) {
    for (let x = 2; x <= 13; x++) {
      setPx(x, y, 235, 195, 145)
    }
  }
  // Eyes & nose
  setPx(5, 8, 40, 35, 35)
  setPx(10, 8, 40, 35, 35)
  setPx(7, 10, 220, 110, 130)
  setPx(8, 10, 220, 110, 130)
  return nativeImage.createFromBitmap(buf, { width: size, height: size })
}

function createTray(): void {
  const icon =
    process.platform === 'darwin' ? nativeImage.createEmpty() : createWindowsTrayIcon()
  tray = new Tray(icon)
  if (process.platform === 'darwin') {
    tray.setTitle('🐈')
  }
  tray.setToolTip('Stella & Stufu')
  rebuildTrayMenu()
}

function stopCursorFeed(): void {
  if (cursorTimer) {
    clearInterval(cursorTimer)
    cursorTimer = null
  }
}

function startCursorFeed(win: BrowserWindow): void {
  stopCursorFeed()
  if (settings.paused) return
  const intervalMs = Math.round(1000 / CONFIG.cursorPollHz)
  cursorTimer = setInterval(() => {
    if (win.isDestroyed()) return
    const cursor = screen.getCursorScreenPoint()
    const bounds = win.getBounds()
    win.webContents.send(IPC_CHANNELS.cursor, {
      x: cursor.x - bounds.x,
      y: cursor.y - bounds.y
    })
  }, intervalMs)
}

function resolveAssetsRoot(): string {
  const packagedAssets = join(process.resourcesPath, 'assets')
  if (app.isPackaged && existsSync(packagedAssets)) {
    return packagedAssets
  }
  return join(app.getAppPath(), 'assets')
}

function registerAssetProtocol(): void {
  const assetsRoot = normalize(resolveAssetsRoot())
  protocol.handle('pet-asset', (request) => {
    const url = new URL(request.url)
    const relPath = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    const target = normalize(join(assetsRoot, relPath))
    if (!target.startsWith(assetsRoot)) {
      return new Response('Forbidden', { status: 403 })
    }
    return net.fetch(pathToFileURL(target).toString())
  })
}

app.whenReady().then(() => {
  app.dock?.hide()
  settingsPath = join(app.getPath('userData'), 'settings.json')
  settings = loadSettings(settingsPath)
  if (settings.startAtLogin) {
    app.setLoginItemSettings({ openAtLogin: true })
  }

  registerAssetProtocol()

  mainWindow = createOverlayWindow()
  createTray()
  startCursorFeed(mainWindow)

  const syncDisplayBounds = (): void => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    const workArea = screen.getPrimaryDisplay().workArea
    mainWindow.setBounds(workArea)
  }

  screen.on('display-metrics-changed', syncDisplayBounds)
  screen.on('display-added', syncDisplayBounds)
  screen.on('display-removed', syncDisplayBounds)

  powerMonitor.on('suspend', () => {
    stopCursorFeed()
  })

  powerMonitor.on('resume', () => {
    syncDisplayBounds()
    if (mainWindow && !mainWindow.isDestroyed()) {
      startCursorFeed(mainWindow)
    }
  })

  ipcMain.on(IPC_CHANNELS.setInteractive, (_event, interactive: boolean) => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    mainWindow.setIgnoreMouseEvents(!interactive)
  })
})

app.on('before-quit', () => {
  if (cursorTimer) {
    clearInterval(cursorTimer)
    cursorTimer = null
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
