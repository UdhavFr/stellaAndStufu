# Product Requirements: Stella & Stufu

## Goal
Make the two cats feel alive on a Mac desktop without ever getting in the way of work.

## Solo behaviours (each cat)
| Behaviour | Requirement |
|---|---|
| Walk, run | Along the floor (top of the Dock), turning at screen edges |
| Jump | A physics arc that lands back on the floor |
| Sleep | Curled, slow breathing, rising "z" particles; a click wakes the cat |
| Groom, stretch, loaf | Occur naturally between other actions |
| Watch pointer | Sits and turns its head toward a nearby pointer; a small sparkle appears |
| Pet | A click gives hearts and a happy pose |
| Drag | Pick up with the mouse; on release the cat falls and lands |

## Pair behaviours (the "lively" requirement)
| Behaviour | What happens |
|---|---|
| Greet | They walk to each other, touch noses, hearts appear |
| Chase | One runs, the other follows; at an edge the roles may swap |
| Pounce | One crouches and leaps at the other, which startles and bats back |
| Groom together | They sit face to face and groom |
| Cuddle nap | They lie down touching and sleep, sharing one "z" trail |
| Follow | One strolls and the other tags along |

Pair moments start about every 20 to 60 seconds when both cats are free.

## Controls (menu bar icon 🐈)
- Show or hide Stella; show or hide Stufu
- Size: small, medium, large
- Liveliness: calm, normal, lively (default: lively)
- Pause
- Play a behaviour now (every solo and pair behaviour, for testing)
- Animation preview; debug overlay
- Start at login
- Quit

## Personality
Each cat has `energy` and `affection` from 0 to 1 (default 0.5) in the config.
Energy raises running and playing; low energy raises sleeping. Affection raises
greeting, cuddling and grooming together. Take values from the trait sheets in
`ASSETS.md` when filled in.

## Not in version 1
Sound, feeding, multiple monitors, Windows, online features, AI chat, auto-update.

## Acceptance criteria
- [ ] Clicking and typing work everywhere except directly on a cat's pixels
- [ ] The app never takes focus and shows no Dock icon
- [ ] Cats stand on the Dock edge and never leave the screen
- [ ] All solo and pair behaviours can be triggered from the menu and finish cleanly
- [ ] Grabbing or hiding a cat mid-interaction leaves neither cat stuck
- [ ] Each cat is recognisable, with no halos, foot jitter or size jumps
- [ ] CPU use in Activity Monitor is low when idle (target under 5%)
- [ ] Settings survive a restart
- [ ] The packaged app launches by double click
