## Summary

<!-- Briefly describe what this PR changes and why. -->

## Checklist

- [ ] `npm run check` (`tsc --noEmit && vitest run`) passes
- [ ] Pure-TS simulation modules (`stateMachine.ts`, `pairDirector.ts`, `physics.ts`, `hitTest.ts`) remain free of DOM/Electron imports and use injectable `rng`/clock
- [ ] New tunable numbers live in `src/shared/config.ts`
- [ ] Overlay never steals keyboard focus or blocks clicks outside cat pixels
- [ ] No `photos/`, `art/raw/`, or hand-edited `slice.py` outputs are committed
- [ ] Updated `LOG.md` / `TASKS.md` (if applicable)
