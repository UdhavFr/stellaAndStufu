# Product Requirements: Stella & Stufu

## Goal
Make the two cats feel alive on a Mac desktop without ever getting in the way of work.

## Solo behaviours (each cat)
| Behaviour | Requirement |
|---|---|
| Walk, run | Along the floor (top of the Dock), turning at screen edges, with smooth acceleration and stride-matched run cadence |
| Jump | A physics arc with takeoff/landing squash-and-stretch, subtle airborne opacity, dust puffs, and landing back on the floor |
| Sleep | Curled, slow subtle breathing, rising "z" particles; a click wakes the cat |
| Groom, stretch, loaf | Occur naturally between other actions |
| Watch pointer | Sits and turns its head toward a nearby pointer; a small sparkle appears |
| Pet | A click gives hearts and a happy pose |
| Drag | Pick up with the mouse (tilts gently with movement); on release carries throw momentum into a fall and lands |

## Pair behaviours
These three are the heart of Stella and Stufu and happen most often.

| Behaviour | What happens |
|---|---|
| **Mirror** | Both do the same action at exactly the same time, usually cleaning; also stretch, loaf or blink. Face to face as mirror images, or side by side facing the same way |
| **Copycat** | When one starts grooming or stretching alone, the other usually joins in sync from wherever it is |
| **Cuddle** | They walk together, press close and stay a long while, awake (snuggle) or asleep |
| **Slap fight** | Face to face, they trade 2 to 6 paw hits with a small impact mark; the one hit flinches. It ends with one backing off, a chase, or making up with a cuddle |
| **Drive-by bap** | Passing each other, one smacks the other and carries on |

Less often: chase, pounce, greet (touch noses) and follow.

Fights are playful: no injury, distress or lasting "winner".

Pair moments start about every 10 to 30 seconds when both cats are free.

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
Shared (from the owner):
- They often do things in sync, cleaning themselves the same way like a mirror
- They cuddle a lot
- They hit each other a lot

Each cat also has `energy`, `affection` and `hitsFirst` from 0 to 1 (default 0.5) in
the config. Energy raises running and playing. Affection raises cuddling. `hitsFirst`
decides which cat tends to start a fight. Take values from the trait sheets in
`ASSETS.md` when filled in.

## Not in version 1
Sound, feeding, multiple monitors, Windows, online features, AI chat, auto-update.

## Acceptance criteria
- [ ] Clicking and typing work everywhere except directly on a cat's pixels
- [ ] The app never takes focus and shows no Dock icon
- [ ] Cats stand on the Dock edge and never leave the screen
- [ ] In Mirror, both cats change pose on the same beat for the whole action
- [ ] In a slap fight the paw visibly reaches the other cat when it flinches
- [ ] Cuddling cats look like they are touching, not stacked stickers
- [ ] All solo and pair behaviours can be triggered from the menu and finish cleanly
- [ ] Grabbing or hiding a cat mid-interaction leaves neither cat stuck
- [ ] Each cat is recognisable, with no halos, foot jitter or size jumps
- [ ] CPU use in Activity Monitor is low when idle (target under 5%)
- [ ] Settings survive a restart
- [ ] The packaged app launches by double click
