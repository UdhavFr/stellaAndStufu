# Tasks

## M1: Overlay
- [ ] 1. Scaffold Electron, TypeScript, Vite, Vitest and the npm scripts.
      Verify: `npm run check` passes and `npm run dev` starts.
- [ ] 2. Transparent panel window over the work area, menu bar 🐈 with Quit, no Dock icon.
      Verify: a test square sits just above the Dock; typing elsewhere is unaffected.
- [ ] 3. Cursor feed and click-through.
      Verify: clicks pass through everywhere except on the square.

**STOP 1:** ask the user to check tasks 2 and 3.

## M2: One living cat
- [ ] 4. Run `python3 scripts/make_placeholders.py` (in a venv with
      `scripts/requirements.txt`). Load manifests, apply fallbacks.
      Verify: tests cover missing animations and a missing cat.
- [ ] 5. Loop, animator, mirroring, floor and edges.
- [ ] 6. Solo state machine with tests using a seeded random source.
      Verify: a simulated hour visits every state and stays in bounds.
- [ ] 7. Jump, drag, fall, pet.
- [ ] 8. Particles and pointer watching.

**STOP 2:** ask the user to watch, pet and drag the placeholder cat.

## M3: Two cats
- [ ] 9. Second cat, personality weights.
- [ ] 10. Pair director: greet, follow, chase. Include abort and timeout tests.
- [ ] 11. Pounce, groom together, cuddle nap.
- [ ] 12. Full menu, "Play a behaviour now", debug overlay, saved settings.

**STOP 3:** ask the user to trigger every behaviour from the menu.

## M4: Real cats
- [ ] 13. Animation preview window (every animation of each cat, on light and dark).
- [ ] 14. Once art is in `art/raw/`, run `slice.py`, report warnings, tune speeds,
      sizes and contact distances. If there is no art yet, skip and note it in the log.

**STOP 4:** ask the user to approve likeness and movement.

## M5: Ship
- [ ] 15. Idle CPU tuning, display changes, sleep and wake.
- [ ] 16. Package, ad-hoc sign, start at login.
- [ ] 17. Write README with run, rebuild-art and uninstall steps.

**STOP 5:** ask the user to run through the acceptance criteria in `PRD.md`.
