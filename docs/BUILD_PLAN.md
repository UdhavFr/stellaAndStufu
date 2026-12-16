# Build Plan: Stella and Stufu Desktop Pets

Read `VIDEO_ANALYSIS.md` first. This file covers what you do, what the agent does, and what we still need to decide.

## 1. Working assumptions (change after you answer section 7)

| Item | Default |
|---|---|
| Platform | macOS, with code kept portable to Windows |
| Stack | Electron, TypeScript, Vite, Canvas 2D |
| Art style | Soft painted sprite like the video |
| Cats on screen | Both at once, each can be hidden |
| Interactions | Video behaviours, plus click to pet and drag to move |
| Use | Personal, run locally, no accounts or network |

## 2. Order of work

The art and the code can progress in parallel, because the app is built first against placeholder shapes.

| Phase | Who | Work | Done when |
|---|---|---|---|
| 0. Inputs | You | Take photos, fill in the trait sheets, answer questions | Folders are complete |
| 1. Shell | Agent | Transparent overlay, tray menu, click-through | A test square shows and clicks pass around it |
| 2. Engine | Agent | Animator, state machine, physics, placeholders | Two placeholder cats roam the floor line |
| 3. Art | You + image tool | Character sheets, then animation strips | You approve each cat's likeness |
| 4. Assets | Agent | `slice.py`, manifests, preview page | No jitter or halos in preview |
| 5. Interaction | Agent | Cursor watching, petting, dragging, particles | Acceptance list passes |
| 6. Cat pair | Agent | Greet, follow, chase, nap together | Triggers without overlap glitches |
| 7. Package | Agent | `.app` or `.exe`, start at login | Launches from a double click |

## 3. Documents to generate next

| File | Purpose |
|---|---|
| `AGENTS.md` | Short standing rules: stack, commands, folder map, coding rules, "read TASKS.md, then update LOG.md" |
| `PRD.md` | Features, behaviours, non-goals, acceptance criteria |
| `ARCHITECTURE.md` | Processes, IPC messages, state machine, manifest format, config values |
| `ASSETS.md` | Trait sheets, image prompts, frame list, naming and quality checks |
| `TASKS.md` | Small ordered tasks, each with a test and a done checkbox |
| `LOG.md` | Dated entries: done, decided, broken, next |
| `START_PROMPT.md` | The single message you paste into the agent to begin |

Both Antigravity (version 1.20.3 or later) and OpenCode read `AGENTS.md`, so one set of files serves either. Keep it short and have it point to the other files.

## 4. Photo guidelines

Put photos in `photos/stella/` and `photos/stufu/`. Aim for 8 to 12 per cat.

**Shots needed**

1. Face, straight on, at the cat's eye level
2. Full left side, standing, all paws and tail visible
3. Full right side, standing
4. From behind, showing tail and back markings
5. From above, showing back pattern
6. Sitting, facing the camera
7. Loaf or lying down
8. Curled asleep
9. Close-up of eyes and nose
10. Any signature pose or habit

Also take **one photo with both cats together**, so their relative sizes are right.

**Rules**

- Use soft daylight. No flash, filters or portrait blur.
- Choose a plain background that contrasts with the fur.
- Show one cat per photo (except the size photo), with nothing covering it.
- Crouch to eye level. Shots from above make legs look short.
- Send original quality. JPG or PNG is safest; convert HEIC if a tool rejects it.
- Keep the collar on in all photos, or off in all of them.

**Trait sheet (fill in one per cat)**

```
Name:
Sex:                     Age:
Size compared to other cat:
Fur length and base colour:
Pattern and where:
One-sided markings (left or right):
Eye colour:              Nose and paw colour:
Tail shape and how it is held:
Collar or accessories:
Personality (lazy, zoomy, curious, shy...):
Favourite habits:
```

Personality changes the state weights, so a lazy cat naps more and a playful one runs more.

## 5. Image prompts

Run a separate chat for each cat so their features do not mix.

### 5.1 Character sheet

```
Attached are photos of my cat, {NAME}. Create a character sheet that looks exactly
like this cat. It will be cut into sprites for a desktop pet app.

Traits to keep identical in every drawing: {TRAITS}

Style: {STYLE}. Clean dark outline, soft shading.
Layout: 4 columns x 3 rows, one full cat per cell, wide gaps, nothing touching.
Poses: standing side view facing right; walking facing right; running facing right;
sitting front; sitting side; loaf; curled asleep; grooming a paw; stretching;
playing; looking up; startled.
Background: one flat solid {KEY_COLOUR}, no gradient, floor or shadows.
No text, labels, hearts, "z" letters, toys or effects.
```

Use magenta `#FF00FF` for `{KEY_COLOUR}`. Switch to bright green only if the cat or collar has pink or purple and no green, including the eyes.

Compare the result with the photos. Ask for fixes until it is clearly your cat, then save it as the **master sheet**.

### 5.2 Animation strips (one request per animation)

```
Using the attached master sheet and photos, draw {NAME} {ACTION} as {N} animation
frames in a single horizontal row, evenly spaced, in order. Side view facing right.
Same size, same proportions, same markings and same ground line in every frame.
Flat solid {KEY_COLOUR} background. No shadows, text or effects.
```

| File | Frames | `{ACTION}` |
|---|---|---|
| `walk` | 6 | walking, one full step cycle |
| `run` | 4 | galloping: gathered, push off, stretched, landing |
| `jump` | 4 | crouch, rising, falling, landing |
| `groom` | 4 | sitting and licking a front paw, eyes closed |
| `idle` | 2 | sitting, eyes open, then blinking |
| `look` | 5 | sitting front, looking left, up-left, up, up-right, right |
| `stretch` | 2 | doing a play-bow stretch |
| `sleep` | 1 | curled up asleep |
| `loaf` | 1 | resting in a loaf |
| `held` | 1 | hanging relaxed, as if picked up |

For `look`, replace "Side view facing right" with "Front view".

That is 30 frames per cat. Walk cycles are the hardest to get right. If six frames come out wrong, ask for four.

## 6. Acceptance checklist

- [ ] Clicks and typing reach other apps everywhere except on a cat
- [ ] Cats stand on the Dock or taskbar edge and stay on screen
- [ ] Walk, run, jump, sleep, groom and cursor watching all work
- [ ] Each cat is recognisably Stella or Stufu
- [ ] No halos, jitter or size popping
- [ ] Tray menu: show or hide each cat, size, pause, start at login, quit
- [ ] CPU use stays low while idle (target under 5%)
- [ ] Settings survive a restart

## 7. Open questions

1. Which computer and operating system will run this?
2. Which agent tool and model will you use?
3. Which image generator do you have (ChatGPT, Gemini, other)?
4. Art style: painted like the video, or true blocky pixel art?
5. Should the two cats interact, and how much?
6. Extras: petting, dragging, feeding, meows, break reminders?
7. One screen or several?
8. Only for you, or will you share the app? Sharing on macOS may need code signing.
9. What are Stella and Stufu like (see the trait sheet)?
