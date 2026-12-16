# AGENTS.md

## Project
A macOS desktop-pet app. Two cats, **Stella** and **Stufu**, live on the user's screen:
they walk above the Dock, run, jump, sleep, groom, watch the pointer, and chase,
play and cuddle with each other. Personal use, offline, no backend.

## Read before working
1. `LOG.md`: where we are now
2. `TASKS.md`: what to do next
3. `PRD.md`: what to build
4. `ARCHITECTURE.md`: how to build it
`ASSETS.md` covers the art. `docs/VIDEO_ANALYSIS.md` is background only.
If documents disagree: PRD, then ARCHITECTURE, then the video analysis.

## Stack (do not change without asking)
- Electron + TypeScript (strict) + Vite, via the electron-vite layout
- HTML Canvas 2D, no UI framework
- Vitest for tests, electron-builder for packaging
- Python 3 for `scripts/` (already written)
- No other runtime dependencies. Use current stable releases and commit the lockfile.

## Commands (create these npm scripts)
- `npm run dev`: run the app
- `npm run check`: type check and tests
- `npm run dist`: build the macOS app for this Mac's chip (`uname -m`)

## How to work
- Do tasks in `TASKS.md` order. Keep going without asking until a **STOP** line.
- A task is done only when `npm run check` passes and its "Verify" line holds.
- Then tick it and add a short entry to `LOG.md`.
- You cannot see the overlay reliably. At each STOP, tell the user exactly what to
  try and what they should see. Never claim a visual behaviour works untested.
- If a choice is missing from the docs, pick the simplest one and record it in `LOG.md`.

## Rules
- The overlay must never block clicks or steal keyboard focus.
- `contextIsolation: true`, `nodeIntegration: false`, typed preload bridge.
- State machine, physics and pair director are pure TypeScript with no DOM or
  Electron imports, with an injectable clock and random source.
- All tunable numbers live in `src/shared/config.ts`.
- A missing animation or cat must never crash the app.
- Never edit `scripts/slice.py` output by hand. Never commit `photos/` or `art/raw/`.
- Do not generate or redraw the cat art yourself. The user supplies it.
