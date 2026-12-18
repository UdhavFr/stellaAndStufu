# Architecture Deep Dive

This document explains how **Stella & Stufu** is structured across Electron processes, how the transparent macOS overlay window works, how pixel-accurate click-through is achieved without Accessibility permissions, and how the security/isolation boundary is enforced.

---

## 1. Process Model

Stella & Stufu uses the standard Electron three-tier process architecture (`main` → `preload` → `renderer`), configured via [`electron.vite.config.ts`](../electron.vite.config.ts):

```mermaid
flowchart LR
  subgraph Main["Main Process (Node.js / Electron)"]
    M1["src/main/index.ts<br/>Window, Tray, Cursor Feed, pet-asset://"]
    M2["src/main/settings.ts<br/>JSON persistence"]
  end

  subgraph Preload["Preload (Isolated Context)"]
    P1["src/preload/index.ts<br/>window.petBridge"]
  end

  subgraph Renderer["Renderer Process (Sandboxed Chromium)"]
    R1["src/renderer/loop.ts<br/>60 Hz sim + Canvas 2D"]
    R2["src/renderer/assets.ts & hitTest.ts<br/>Alpha masks & pixel hit-test"]
    R3["src/renderer/preview.ts<br/>Animation Preview window"]
  end

  M1 -- "IPC: cursor (30 Hz), settings, command" --> P1
  P1 -- "contextBridge callbacks" --> R1
  R1 -- "petBridge.setInteractive(bool)" --> P1
  P1 -- "IPC: set-interactive" --> M1
  R1 -. "fetch('pet-asset://assets/...')" .-> M1
  R3 -. "fetch('pet-asset://assets/...')" .-> M1
```

### Main Process ([`src/main/index.ts`](../src/main/index.ts), [`src/main/settings.ts`](../src/main/settings.ts))
- Owns the application lifecycle (`app.whenReady()`, `before-quit`, `window-all-closed`).
- Creates and manages the overlay `BrowserWindow` (`mainWindow`), the optional Animation Preview `BrowserWindow` (`previewWindow`), and the menu bar `Tray` (`tray`).
- Registers the privileged `pet-asset://` custom protocol before `app.whenReady()`.
- Runs the 30 Hz cursor polling loop (`startCursorFeed`) and toggles `mainWindow.setIgnoreMouseEvents(!interactive)` on `set-interactive` IPC messages.
- Loads and saves [`AppSettings`](../src/shared/types.ts#L38-L46) as JSON in `app.getPath('userData')/settings.json` via [`loadSettings`](../src/main/settings.ts#L47-L57) and [`saveSettings`](../src/main/settings.ts#L59-L66).

### Preload Script ([`src/preload/index.ts`](../src/preload/index.ts))
- Exposes a minimal, typed [`PetBridge`](../src/shared/types.ts#L89-L94) API on `window.petBridge` using `contextBridge.exposeInMainWorld`.
- Wraps `ipcRenderer.on` subscriptions so each listener returns an unsubscribe function, and exposes `setInteractive(interactive: boolean)` for one-way `ipcRenderer.send`.

### Renderer Process ([`src/renderer/`](../src/renderer/))
- **`index.html` + `loop.ts`**: Full-screen transparent HTML5 Canvas 2D stage (`#stage`), fixed 60 Hz simulation accumulator, hit-testing, pointer drag/pet handling, and rendering.
- **`preview.html` + `preview.ts`**: Separate `BrowserWindow` (no preload needed; loads assets directly via `pet-asset://`) for inspecting all animations on light/dark backgrounds with an optional anchor crosshair.
- **Pure-TS simulation modules**: [`cat.ts`](../src/renderer/cat.ts), [`stateMachine.ts`](../src/renderer/stateMachine.ts), [`pairDirector.ts`](../src/renderer/pairDirector.ts), [`physics.ts`](../src/renderer/physics.ts), [`particles.ts`](../src/renderer/particles.ts), [`animator.ts`](../src/renderer/animator.ts), and [`hitTest.ts`](../src/renderer/hitTest.ts) contain zero DOM or Electron imports.

---

## 2. Windowing & macOS Overlay Mechanics

The overlay window is created in [`createOverlayWindow()`](../src/main/index.ts#L101-L146) using `screen.getPrimaryDisplay().workArea`:

| Option / Call | Value / Argument | Purpose |
|---|---|---|
| Bounds (`x`, `y`, `width`, `height`) | `screen.getPrimaryDisplay().workArea` | Covers the usable desktop area; the bottom edge (`floorY = height`) sits directly on top of the macOS Dock (or screen bottom if the Dock is hidden/side-mounted). |
| `type` (macOS only) | `'panel'` | Uses a non-activating `NSPanel` on macOS so the overlay floats above normal windows without stealing focus or activating the app. |
| `transparent`, `frame`, `hasShadow` | `true`, `false`, `false` | Frameless, shadowless, fully transparent canvas surface. |
| `resizable`, `movable`, `focusable`, `skipTaskbar` | `false`, `false`, `false`, `true` | Prevents user resizing/moving, keeps keyboard focus with the active app, and hides from task switchers. |
| `acceptFirstMouse` | `true` | Allows a single click on a cat to register immediately without requiring an activation click first. |
| `show` + `ready-to-show` | `false`, then `win.showInactive()` | Prevents white flash on startup and shows the window without focusing it. |
| `setAlwaysOnTop` | `(true, 'screen-saver')` | Places the overlay at the screen-saver window level so cats stay visible over regular windows. |
| `setVisibleOnAllWorkspaces` | `(true, { visibleOnFullScreen: true })` | Keeps cats visible across macOS Spaces and full-screen apps. |
| `app.dock?.hide()` | Called in `app.whenReady()` | Hides the Dock icon (paired with `LSUIElement: true` in packaged builds). |

### Display & Power-Monitor Lifecycle
In [`src/main/index.ts`](../src/main/index.ts#L374-L393):
- `syncDisplayBounds()` reads `screen.getPrimaryDisplay().workArea` and calls `mainWindow.setBounds(workArea)`. It is bound to `display-metrics-changed`, `display-added`, and `display-removed`.
- In the renderer, `window.addEventListener('resize', resizeCanvas)` updates `width`, `height`, and `devicePixelRatio`, keeps grounded cats snapped to the new `floorY` (`Math.abs(cat.y - prevHeight) < 2`), and clamps both cats inside the new bounds.
- `powerMonitor` `suspend` stops the 30 Hz cursor feed (`stopCursorFeed()`); `resume` re-syncs display bounds and restarts the cursor feed (unless `settings.paused` is `true`).

### Tray Icon
- On macOS (`process.platform === 'darwin'`), [`createTray()`](../src/main/index.ts#L306-L315) creates an empty `NativeImage` and calls `tray.setTitle('🐈')`.
- On Windows (for cross-platform development), [`createWindowsTrayIcon()`](../src/main/index.ts#L275-L304) builds a 16×16 BGRA bitmap cat-face icon so the tray entry is visible.

---

## 3. Click-Through & Hit-Testing Pipeline

Because a window with `setIgnoreMouseEvents(true)` does not receive `mousemove` events in the renderer, Stella & Stufu drives hit-testing from the main process:

```mermaid
sequenceDiagram
  participant Main as Main (30 Hz timer)
  participant Renderer as Renderer (loop.ts)
  participant OS as macOS Window Server

  Main->>Main: screen.getCursorScreenPoint() - win.getBounds()
  Main->>Renderer: IPC 'cursor' { x, y }
  Renderer->>Renderer: hitTestPoint(x, y) against cached alphaMask
  alt Hit state changed
    Renderer->>Main: IPC 'set-interactive' (true / false)
    Main->>OS: win.setIgnoreMouseEvents(!interactive)
  end
  Note over Renderer: On pointerdown: canvas.setPointerCapture(pointerId)<br/>interactive stays true until pointerup/pointercancel
```

1. **Initial state**: [`createOverlayWindow()`](../src/main/index.ts#L129) calls `win.setIgnoreMouseEvents(true)`.
2. **30 Hz Cursor Feed**: [`startCursorFeed()`](../src/main/index.ts#L324-L337) polls `screen.getCursorScreenPoint()` at `CONFIG.cursorPollHz` (`30` Hz), subtracts `win.getBounds()`, and sends `{ x, y }` over `IPC_CHANNELS.cursor`. The timer is paused when `settings.paused` is `true` or the system is suspended.
3. **Per-Frame Cached Alpha Masks**: When [`loadCatAssets()`](../src/renderer/assets.ts#L188-L255) loads each PNG frame, [`extractAlphaMask()`](../src/renderer/assets.ts#L150-L165) draws the image once onto an offscreen canvas and stores its alpha channel in a `Uint8Array` (`mask[i] = data[i * 4 + 3]`). No `getImageData()` is ever called on the live overlay canvas.
4. **Coordinate Mapping & Hit-Testing**:
   - [`hitTestPoint(px, py)`](../src/renderer/loop.ts#L128-L157) first checks the combined cuddle bounding rect (`isPointInRect`) if `pair.mode === 'cuddle' && pair.pairArt !== null` and both cats are visible.
   - Otherwise, it tests the front-most cat first (`pair.frontCatName === 'stella' ? [0, 1] : [1, 0]`).
   - [`windowPointToFramePixel()`](../src/renderer/animator.ts#L95-L115) converts window coordinates `(px, py)` to unscaled image-pixel coordinates `(localX, localY)`, accounting for `anchorX`, `anchorY`, `scale`, and horizontal mirroring (`choice.mirror ? choice.drawWidth - choice.anchorX : choice.anchorX` and `choice.frame.width - 1 - unscaledX`).
   - [`isPointInAlphaMask()`](../src/renderer/hitTest.ts#L21-L36) returns `true` if `alphaMask[py * maskWidth + px] > CONFIG.hitTestAlphaThreshold` (`10`).
5. **Interactive Toggling & Pointer Capture**:
   - [`updateInteractivity()`](../src/renderer/loop.ts#L159-L165) computes `interactive = dragging || pointerDown || hitTestPoint(point.x, point.y) !== null` and sends `set-interactive` only when `interactive !== lastInteractive`.
   - On `pointerdown`, `loop.ts` calls `canvas.setPointerCapture(e.pointerId)` and ensures `setInteractive(true)` so fast drags never lose pointer tracking even if the cursor temporarily outruns the cat sprite.
6. **Why No Accessibility Permissions Are Required**:
   - `screen.getCursorScreenPoint()` in Electron reads the global pointer position without monitoring keystrokes or inspecting other apps' UI trees, and `setIgnoreMouseEvents` is a native `NSWindow` property. Therefore, macOS does **not** prompt for Accessibility or Input Monitoring permissions.

---

## 4. Security & Isolation Model

- **Renderer Sandboxing**: Both `mainWindow` and `previewWindow` set `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
- **Typed IPC Contract** ([`src/shared/types.ts`](../src/shared/types.ts#L82-L94)):

| Channel | Direction | Payload | Purpose |
|---|---|---|---|
| `cursor` | Main → Renderer | `CursorPoint` (`{ x, y }`) | Window-relative pointer coordinates at 30 Hz |
| `settings` | Main → Renderer | `AppSettings` | Full settings snapshot on load and on every tray change |
| `command` | Main → Renderer | `BehaviourCommand` (`{ target, behaviour }`) | Menu-triggered solo or pair behaviour |
| `set-interactive` | Renderer → Main | `boolean` | Toggles `win.setIgnoreMouseEvents(!interactive)` |

- **Custom `pet-asset://` Protocol** ([`src/main/index.ts`](../src/main/index.ts#L27-L37), [`registerAssetProtocol()`](../src/main/index.ts#L347-L358)):
  - Registered as privileged (`standard`, `secure`, `supportFetchAPI`, `corsEnabled`) so `fetch()` works from the sandboxed renderer.
  - Resolves `process.resourcesPath/assets` when packaged (`app.isPackaged && existsSync(packagedAssets)`) or `app.getAppPath()/assets` in development.
  - Normalizes the requested path and enforces `target.startsWith(assetsRoot)` (returning HTTP `403 Forbidden` on path traversal attempts) before delegating to `net.fetch(pathToFileURL(target).toString())`.
