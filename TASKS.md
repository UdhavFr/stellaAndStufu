# Tasks

## M1: Overlay
- [x] 1. Scaffold Electron, TypeScript, Vite, Vitest and the npm scripts.
      Verify: `npm run check` passes and `npm run dev` starts.
- [x] 2. Transparent panel window over the work area, menu bar 🐈 with Quit, no Dock icon.
      Verify: a test square sits just above the Dock; typing elsewhere is unaffected.
- [x] 3. Cursor feed and click-through.
      Verify: clicks pass through everywhere except on the square.

**STOP 1:** ask the user to check tasks 2 and 3.

## M2: One living cat
- [x] 4. Run `python3 scripts/make_placeholders.py` (in a venv with
      `scripts/requirements.txt`). Load manifests, apply fallbacks.
      Verify: tests cover missing animations and a missing cat.
- [x] 5. Loop, animator, mirroring, floor and edges.
- [x] 6. Solo state machine with tests using a seeded random source.
      Verify: a simulated hour visits every state and stays in bounds.
- [x] 7. Jump, drag, fall, pet.
- [x] 8. Particles and pointer watching.

**STOP 2:** ask the user to watch, pet and drag the placeholder cat.

## M3: Two cats
- [x] 9. Second cat, personality values.
- [x] 10. Pair director with the shared clock: mirror and copycat.
      Verify: tests show both cats on the same phase on every tick, and clean aborts.
- [x] 11. Cuddle (with pair art and fallback), slap fight and drive-by bap.
      Verify: tests cover contact timing, every ending, and abort at each step.
- [x] 11b. Chase, pounce, greet, follow.
- [x] 12. Full menu, "Play a behaviour now", debug overlay, saved settings.

**STOP 3:** ask the user to trigger every behaviour from the menu.

## M4: Real cats
- [x] 13. Animation preview window (every animation of each cat, on light and dark).
- [x] 14. Once art is in `art/raw/`, run `slice.py`, report warnings, tune speeds,
      sizes and contact distances. If there is no art yet, skip and note it in the log.

**STOP 4:** ask the user to approve likeness and movement.

## M5: Ship
- [x] 15. Idle CPU tuning, display changes, sleep and wake.
- [x] 16. Package, ad-hoc sign, start at login.
- [x] 17. Write README with run, rebuild-art and uninstall steps.

**STOP 5:** ask the user to run through the acceptance criteria in `PRD.md`.
