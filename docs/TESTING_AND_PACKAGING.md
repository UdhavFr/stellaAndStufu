# Testing & Packaging

This document describes the automated test suite, development/build commands, macOS packaging with `electron-builder`, and the GitHub Actions CI/CD workflow.

---

## 1. Pure-TS Simulation Tests ([`tests/`](../tests/))

Because the simulation modules (`stateMachine.ts`, `pairDirector.ts`, `physics.ts`, `hitTest.ts`, `assets.ts`, `settings.ts`) have no DOM or Electron dependencies, Vitest runs them directly in Node (`environment: 'node'` in [`vitest.config.ts`](../vitest.config.ts)).

### Deterministic Seeding & Fixed Bounds
Simulation tests in [`tests/stateMachine.test.ts`](../tests/stateMachine.test.ts) and [`tests/pairDirector.test.ts`](../tests/pairDirector.test.ts) inject:
- **`mulberry32(seed)`**: A 32-bit deterministic PRNG (`() => number`) so state transitions, durations, and pair selections are 100% reproducible.
- **`BOUNDS: StageBounds`**: Fixed `{ width: 1200, floorY: 800, catHalfWidth: 95 }` with fixed `dt = 1 / 60`.

### Test Coverage (5 files, 25 tests)
| Test File | What It Verifies |
|---|---|
| [`tests/assets.test.ts`](../tests/assets.test.ts) | `resolveAnimation` fallback chains (`run → walk → idle`, `jump → run → walk → idle`, `flinch → startled → idle`, `loaf → sleep → idle`), `swat → idle` `lungeFallback` flag, missing `idle` first-frame fallback, empty/missing cat manifest safety, and `resolvePairAnimation` (`snuggle → cuddle → null`). |
| [`tests/hitTest.test.ts`](../tests/hitTest.test.ts) | `isPointInRect` boundary inclusivity and `isPointInAlphaMask` alpha-threshold checks (`Uint8Array` mask + out-of-bounds). |
| [`tests/settings.test.ts`](../tests/settings.test.ts) | `parseSettingsJson` resilience on malformed JSON / `null` and field-by-field fallback for invalid values. |
| [`tests/stateMachine.test.ts`](../tests/stateMachine.test.ts) | 1 simulated hour (`216,000` steps) visiting all 8 autonomous solo states without leaving bounds; jump arc & landing; drag, throw momentum & fall; waking a sleeping cat on pet; `watch` entry & `pickLookFrameIndex` angles; landing squash spring recovery; situational solo spacing (pass-through, runner nudge, stationary separation). |
| [`tests/pairDirector.test.ts`](../tests/pairDirector.test.ts) | Identical `sharedPhase` across both cats in `mirror` and `copycat`; clean aborts on drag, hide, pause, and pet; `cuddle` approach, `pairArt`, `wakeCuddle` hearts & split; `slapFight` contact timing, impact mark, flinch recoil, `breakUpFight`, and abort; `driveByBap` crossing trigger; `chase`, `pounce` (ballistic arc), `greet`, and `follow` completion. |

---

## 2. NPM Scripts ([`package.json`](../package.json))

| Command | Action |
|---|---|
| `npm run check` | Runs `tsc --noEmit && vitest run` (strict TypeScript check + all 25 Vitest tests). |
| `npm run build` | Compiles `main`, `preload`, and `renderer` (`index.html` + `preview.html`) into `out/` via `electron-vite build`. |
| `npm run dev` | Starts `electron-vite dev` with hot-reload for development. |
| `npm run dist` | Runs `electron-vite build && electron-builder --mac` to package the macOS `.app` and `.dmg` into `dist/`. |

> **Windows note:** On systems where PowerShell's execution policy blocks `npm.ps1`, invoke `npm.cmd run check` instead.

---

## 3. macOS Packaging (`electron-builder`) & Signing

Configured under `build` in [`package.json`](../package.json#L13-L43):
- **`appId`**: `com.stellaandstufu.desktoppets`
- **`productName`**: `Stella & Stufu`
- **`files`**: `out/**/*`, `package.json`
- **`extraResources`**: Copies `assets/` into `<App>.app/Contents/Resources/assets/` (excluding `.gitkeep`).
- **`mac.target`**: `["dir", "dmg"]`
- **`mac.extendInfo.LSUIElement`**: `true` (hides the app from the macOS Dock and Cmd+Tab switcher).
- **`mac.identity`**: `null` in `package.json` (disables `electron-builder`'s built-in code signing step so local and CI builds do not require an Apple Developer certificate).

### Ad-Hoc Signing & Verification
To allow the packaged app to launch on Apple Silicon without a paid Developer ID certificate, ad-hoc sign the `.app` bundle and verify the signature:

```bash
codesign --force --deep --sign - "dist/mac-arm64/Stella & Stufu.app"
codesign -dv "dist/mac-arm64/Stella & Stufu.app"
```

### Gatekeeper & Start at Login
- **Gatekeeper**: If macOS blocks a downloaded or copied build on first launch, open **System Settings → Privacy & Security** and click **Open Anyway** (or run `xattr -cr "/Applications/Stella & Stufu.app"` for personal local builds).
- **Start at login**: Toggling **🐈 → Start at login** calls `app.setLoginItemSettings({ openAtLogin: settings.startAtLogin })` in [`src/main/index.ts`](../src/main/index.ts#L95-L97). This only takes effect reliably in the packaged `.app` bundle, not in `npm run dev`.

---

## 4. GitHub Actions CI/CD ([`.github/workflows/build-mac.yml`](../.github/workflows/build-mac.yml))

Every push to `main` (or manual `workflow_dispatch`) triggers the `build-mac` job on `macos-latest`:
1. Installs Node.js 22 and dependencies (`npm ci`).
2. Runs `npm run check` (`tsc --noEmit && vitest run`).
3. Builds a universal macOS `.app` (`npx electron-vite build && npx electron-builder --mac dir --universal` with `CSC_IDENTITY_AUTO_DISCOVERY: 'false'`).
4. Ad-hoc signs `dist/mac-universal/Stella & Stufu.app` with `codesign --force --deep --sign -`, verifies with `codesign -dv`, and creates `dist/StellaAndStufu-universal.dmg` via `hdiutil`.
5. Uploads the `.dmg` as a workflow artifact (`StellaAndStufu-macOS-dmg`) and publishes/updates the `v0.1.0` GitHub Release.
