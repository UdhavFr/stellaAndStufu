import { existsSync } from 'fs'
import { join, normalize } from 'path'
import { pathToFileURL } from 'url'
import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  net,
  powerMonitor,
  protocol,
  screen,
  Tray
} from 'electron'
import {
  clamp01,
  resolveBehaviorProfile,
  spontaneityToLiveliness
} from '../shared/behaviorProfile'
import { CONFIG } from '../shared/config'
import {
  DEFAULT_SETTINGS,
  IPC_CHANNELS,
  type AppSettings,
  type BehaviourCommand,
  type BehaviorPreset,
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
let controlsWindow: BrowserWindow | null = null
let tray: Tray | null = null
let cursorTimer: ReturnType<typeof setInterval> | null = null
let applyingOverlayBounds = false
let overlayBoundsTimer: ReturnType<typeof setTimeout> | null = null
let settings: AppSettings = { ...DEFAULT_SETTINGS }
let settingsPath = ''
let lastNonFocusState: {
  preset: BehaviorPreset
  spontaneity: number
  subtlety: number
  liveliness: Liveliness
} = {
  preset: 'playful',
  ...CONFIG.presets.playful
}

function getTargetOverlayBounds(): Electron.Rectangle {
  const wa = screen.getPrimaryDisplay().workArea
  return {
    x: Math.round(wa.x),
    y: Math.round(wa.y),
    width: Math.round(wa.width),
    height: Math.round(wa.height)
  }
}

function applyOverlayBounds(win: BrowserWindow | null = mainWindow): void {
  if (!win || win.isDestroyed() || applyingOverlayBounds) return
  const target = getTargetOverlayBounds()
  const cur = win.getBounds()
  if (
    cur.x === target.x &&
    cur.y === target.y &&
    cur.width === target.width &&
    cur.height === target.height
  ) {
    return
  }
  applyingOverlayBounds = true
  try {
    win.setResizable(true)
    win.setMovable(true)
    win.setBounds(target)
    win.setResizable(false)
    win.setMovable(false)
  } finally {
    applyingOverlayBounds = false
  }
}

function scheduleOverlayBoundsSync(): void {
  if (applyingOverlayBounds || overlayBoundsTimer) return
  overlayBoundsTimer = setTimeout(() => {
    overlayBoundsTimer = null
    applyOverlayBounds(mainWindow)
  }, 16)
}

function centerWindowOnOverlayDisplay(win: BrowserWindow, width: number, height: number): void {
  const refBounds =
    mainWindow && !mainWindow.isDestroyed()
      ? mainWindow.getBounds()
      : screen.getPrimaryDisplay().workArea
  const wa = screen.getDisplayNearestPoint({ x: refBounds.x, y: refBounds.y }).workArea
  const x = Math.round(wa.x + (wa.width - width) / 2)
  const y = Math.round(wa.y + (wa.height - height) / 2)
  win.setPosition(x, y)
}

function openPreviewWindow(): void {
  if (previewWindow && !previewWindow.isDestroyed()) {
    previewWindow.focus()
    return
  }

  const width = 920
  const height = 700
  const win = new BrowserWindow({
    width,
    height,
    show: false,
    ...(process.platform === 'darwin' ? { type: 'panel' as const } : {}),
    title: 'Stella & Stufu — Animation Preview',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  previewWindow = win

  win.once('ready-to-show', () => {
    centerWindowOnOverlayDisplay(win, width, height)
    win.show()
    applyOverlayBounds(mainWindow)
  })

  win.on('closed', () => {
    previewWindow = null
    applyOverlayBounds(mainWindow)
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/preview.html`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/preview.html'))
  }
}

function openControlsWindow(): void {
  if (controlsWindow && !controlsWindow.isDestroyed()) {
    controlsWindow.focus()
    return
  }

  const width = 420
  const height = 430
  const win = new BrowserWindow({
    width,
    height,
    show: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    ...(process.platform === 'darwin' ? { type: 'panel' as const } : {}),
    title: 'Stella & Stufu — Behaviour Controls',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  controlsWindow = win

  win.once('ready-to-show', () => {
    centerWindowOnOverlayDisplay(win, width, height)
    win.show()
    applyOverlayBounds(mainWindow)
  })

  win.on('closed', () => {
    controlsWindow = null
    applyOverlayBounds(mainWindow)
  })

  win.webContents.on('did-finish-load', () => {
    if (!win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.settings, settings)
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/controls.html`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/controls.html'))
  }
}

function sendSettings(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(IPC_CHANNELS.settings, settings)
  }
  if (controlsWindow && !controlsWindow.isDestroyed()) {
    controlsWindow.webContents.send(IPC_CHANNELS.settings, settings)
  }
}

function sendCommand(cmd: BehaviourCommand): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.webContents.send(IPC_CHANNELS.command, cmd)
}

function shouldRunCursorFeed(): boolean {
  if (settings.paused) return false
  const clickThrough =
    settings.focusClickThrough && settings.subtlety >= CONFIG.subtlety.clickThroughThreshold
  if (!clickThrough) return true
  const profile = resolveBehaviorProfile(settings.spontaneity, settings.subtlety)
  return profile.watchRadiusPt > 0
}

function syncCursorFeed(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (shouldRunCursorFeed()) {
    startCursorFeed(mainWindow)
  } else {
    stopCursorFeed()
    if (settings.focusClickThrough && settings.subtlety >= CONFIG.subtlety.clickThroughThreshold) {
      mainWindow.setIgnoreMouseEvents(true)
    }
  }
}

function updateSettings(patch: Partial<AppSettings>): void {
  const next: AppSettings = { ...settings, ...patch }

  if (patch.preset && patch.preset !== 'custom') {
    const p = CONFIG.presets[patch.preset]
    next.spontaneity = p.spontaneity
    next.subtlety = p.subtlety
    next.liveliness = p.liveliness
  } else {
    if ('spontaneity' in patch && typeof patch.spontaneity === 'number') {
      next.spontaneity = clamp01(patch.spontaneity)
      next.liveliness = spontaneityToLiveliness(next.spontaneity)
      if (!('preset' in patch)) {
        next.preset = 'custom'
      }
    }
    if ('subtlety' in patch && typeof patch.subtlety === 'number') {
      next.subtlety = clamp01(patch.subtlety)
      if (!('preset' in patch)) {
        next.preset = 'custom'
      }
    }
  }

  settings = next
  if (settings.preset !== 'focus') {
    lastNonFocusState = {
      preset: settings.preset,
      spontaneity: settings.spontaneity,
      subtlety: settings.subtlety,
      liveliness: settings.liveliness
    }
  }

  saveSettings(settingsPath, settings)
  sendSettings()
  syncCursorFeed()
  if ('startAtLogin' in patch) {
    app.setLoginItemSettings({ openAtLogin: settings.startAtLogin })
  }
  rebuildTrayMenu()
}

function applyPreset(preset: 'focus' | 'chill' | 'playful'): void {
  updateSettings({ preset })
}

function toggleFocusMode(): void {
  if (settings.preset === 'focus') {
    updateSettings({ ...lastNonFocusState })
  } else {
    lastNonFocusState = {
      preset: settings.preset,
      spontaneity: settings.spontaneity,
      subtlety: settings.subtlety,
      liveliness: settings.liveliness
    }
    applyPreset('focus')
  }
}

function createOverlayWindow(): BrowserWindow {
  const workArea = getTargetOverlayBounds()

  const win = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
    ...(process.platform === 'darwin' ? { type: 'panel' as const } : {}),
    transparent: true,
    backgroundColor: '#00000000',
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
      sandbox: true,
      backgroundThrottling: false
    }
  })

  win.setAlwaysOnTop(true, 'screen-saver')
  win.setVisibleOnAllWorkspaces(true, {
    visibleOnFullScreen: true,
    skipTransformProcessType: true
  })
  win.setIgnoreMouseEvents(true)

  win.once('ready-to-show', () => {
    applyOverlayBounds(win)
    win.showInactive()
  })

  // Guard against macOS WindowServer randomly shifting or collapsing NSPanel bounds.
  win.on('move', scheduleOverlayBoundsSync)
  win.on('resize', scheduleOverlayBoundsSync)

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

  const presetItem = (
    preset: 'focus' | 'chill' | 'playful',
    label: string
  ): Electron.MenuItemConstructorOptions => ({
    label,
    type: 'radio',
    checked: settings.preset === preset,
    click: () => applyPreset(preset)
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
      label: 'Mode',
      submenu: [
        presetItem('focus', 'Focus (Coding)'),
        presetItem('chill', 'Chill'),
        presetItem('playful', 'Playful (Free)'),
        {
          label: `Custom (${Math.round(settings.spontaneity * 100)}% / ${Math.round(settings.subtlety * 100)}%)`,
          type: 'radio',
          checked: settings.preset === 'custom',
          click: () => openControlsWindow()
        },
        { type: 'separator' },
        {
          label: settings.preset === 'focus' ? 'Switch to Free Mode' : 'Switch to Focus Mode',
          accelerator: CONFIG.focusShortcut,
          click: () => toggleFocusMode()
        },
        {
          label: 'Click-through when subtle',
          type: 'checkbox',
          checked: settings.focusClickThrough,
          click: (item) => updateSettings({ focusClickThrough: item.checked })
        }
      ]
    },
    {
      label: 'Behaviour controls…',
      click: () => openControlsWindow()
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
  if (!shouldRunCursorFeed()) return
  const intervalMs = Math.round(1000 / CONFIG.cursorPollHz)
  let lastSentX = Number.NaN
  let lastSentY = Number.NaN
  cursorTimer = setInterval(() => {
    if (win.isDestroyed()) return
    const cursor = screen.getCursorScreenPoint()
    const bounds = win.getBounds()
    const x = cursor.x - bounds.x
    const y = cursor.y - bounds.y
    if (x === lastSentX && y === lastSentY) return
    lastSentX = x
    lastSentY = y
    win.webContents.send(IPC_CHANNELS.cursor, { x, y })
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
  // Packaged macOS builds already set LSUIElement: true in Info.plist.
  if (!app.isPackaged) {
    app.dock?.hide()
  }
  settingsPath = join(app.getPath('userData'), 'settings.json')
  settings = loadSettings(settingsPath)
  if (settings.startAtLogin) {
    app.setLoginItemSettings({ openAtLogin: true })
  }

  registerAssetProtocol()

  mainWindow = createOverlayWindow()
  createTray()
  syncCursorFeed()

  try {
    globalShortcut.register(CONFIG.focusShortcut, () => {
      toggleFocusMode()
    })
  } catch {
    // Ignore global shortcut registration failures if another app owns the hotkey.
  }

  const syncDisplayBounds = (): void => {
    applyOverlayBounds(mainWindow)
  }

  screen.on('display-metrics-changed', syncDisplayBounds)
  screen.on('display-added', syncDisplayBounds)
  screen.on('display-removed', syncDisplayBounds)

  powerMonitor.on('suspend', () => {
    stopCursorFeed()
  })

  powerMonitor.on('resume', () => {
    syncDisplayBounds()
    syncCursorFeed()
  })

  ipcMain.on(IPC_CHANNELS.setInteractive, (_event, interactive: boolean) => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    mainWindow.setIgnoreMouseEvents(!interactive)
  })

  ipcMain.handle(IPC_CHANNELS.getSettings, () => settings)

  ipcMain.on(IPC_CHANNELS.updateSettings, (_event, patch: Partial<AppSettings>) => {
    if (patch && typeof patch === 'object') {
      updateSettings(patch)
    }
  })
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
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
