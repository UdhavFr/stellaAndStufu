# Desktop Pet Video: Analysis and Replication Spec

**Source:** `Pickle_now_lives_in_my_Mac___.mp4` (19.85 s, 720×1280, 30 fps)
**Goal:** give a coding agent (Antigravity, OpenCode, etc.) enough detail to rebuild this behaviour for other cats.

## How to read this file

| Tag | Meaning |
|---|---|
| **[SEEN]** | Visible in the frames or heard in the audio |
| **[INFERRED]** | Deduced from what is visible; not shown directly |
| **[PROPOSED]** | Our design choice for the rebuild; not from the video |

## 1. Summary

A man photographs his cat Pickle, has ChatGPT turn the photos into a character sheet of illustrated poses, then has Claude Code write an app. The result is a cat that lives on his MacBook desktop: it walks above the Dock, runs, jumps, sleeps, grooms, and watches the mouse pointer. **[SEEN]**

## 2. Narration (machine transcribed, lightly corrected)

> I just installed my cat on my MacBook and now he can run around my screen, jump, sleep and clean himself while I'm working. First I took some photos of Pickle, uploaded them to ChatGPT and created a pixel art style character in different poses. Then I gave it to Claude Code and it wrote the code to turn him into my interactive digital pet. And now I have two cats to distract me while I work.

The on-screen caption reads "then I wrote the code", while the audio says Claude Code wrote it.

## 3. Timeline

| Time (s) | On screen | What it tells a builder |
|---|---|---|
| 0.0–1.3 | Man holds up Pickle; title "Installed my Cat" | Real cat: long-haired, cream/grey, tabby face and legs, blue eyes |
| 1.3–3.0 | Illustrated cat walks just above the Dock | Floor is the top edge of the Dock; tail up; side view |
| 3.0–4.3 | Cat gallops across the screen | Separate run cycle (body bunches, then stretches) |
| 4.3–4.9 | Cat jumps through the air and lands standing | Arc movement with airborne poses |
| 4.9–5.6 | Curled up asleep beside the Trash; "z z z" floats up | Sleep pose plus a particle effect |
| 5.6–6.9 | Sits and licks its paw, eyes closed | Multi-frame grooming loop |
| 6.9–8.2 | Photographs Pickle with a phone | Portrait-style photos, cat facing camera |
| 8.2–9.5 | Drags 3 HEIC photos into ChatGPT, prompt already typed | See section 4 |
| 9.5–12.5 | Result: a grid of poses; title "Pixel-art style" | See section 5. A loaf-pose cat also sits on top of the ChatGPT window |
| 12.5–13.9 | Clicks the Claude icon in the Dock | "then I gave it to Claude Code" |
| 13.9–15.2 | Editor with a Claude Code input box | See section 6 |
| 15.2–17.0 | Sitting cat turns its head toward the pointer; a sparkle twinkles above | Cursor gaze tracking plus a particle effect |
| 17.0–19.8 | Real Pickle is petted beside the laptop | Outro |

## 4. The image prompt

Three photos are dragged in (the drag badge shows 3; visible names include `IMG_5705.HEIC` and `IMG_5733.HEIC`). **[SEEN]**

The prompt is cut off at the right edge. This is all that is legible; `[…]` marks what is hidden:

> Attached are the photos of my cat, Pickle. I […] sheet. It should look like him and be created […] later. Create a character sheet.

The useful ideas are: attach real photos, ask for a likeness, say the art will be used later, and ask for a character sheet. Our full prompts are in `BUILD_PLAN.md`.

## 5. The character sheet

A 4×4 grid of 16 drawings on a near-white background, warm illustrated style with outlines. **[SEEN]** Descriptions of small poses are approximate.

| Row | Column 1 | Column 2 | Column 3 | Column 4 |
|---|---|---|---|---|
| 1 | Head expression | Head expression | Head expression | Head expression |
| 2 | Standing, side | Sitting, front | Sitting, angled | Walking |
| 3 | Stretch (play bow) | Sitting upright | Playing with red yarn | Curled asleep with "z" |
| 4 | Standing with hearts | Loaf | Grooming paw | Startled, with "!!" |

Although called "pixel art", the final cat looks like a detailed painted sprite with soft fur shading, not blocky low-resolution pixels. Choose your style deliberately.

## 6. The coding step

- A code editor with a Claude Code panel is shown, with the hint "⌘ Esc to focus or unfocus Claude". **[SEEN]**
- The model selector appears to show an Opus model on high effort, but the version is not legible. **[SEEN, uncertain]**
- **No code, file names, language or framework can be read.** Everything about the tech stack below is **[PROPOSED]**.

## 7. The missing step

The character sheet has one walking drawing and no galloping or jumping frames. The finished app clearly shows several walk, run, jump and grooming frames. **[SEEN]**

So he most likely generated extra animation frames after the sheet. The ChatGPT window shows further messages below the image, but their text is unreadable. **[INFERRED]**

**This is the most important point for replication: a 16-pose sheet alone will give you a stiff, sliding cat. You need dedicated frame strips per animation.**

## 8. Behaviour spec

### 8.1 Observed behaviours

| Behaviour | Visual detail [SEEN] | Implementation [PROPOSED] |
|---|---|---|
| Overlay | Cat draws over the desktop and over app windows; no window frame | Transparent, frameless, always-on-top window |
| Walk | Legs cycle, tail up, moves along the Dock | 4–6 frames at 8 fps, about 60 pt/s |
| Run | Bunched and stretched gallop poses | 4 frames at 12 fps, about 260 pt/s |
| Jump | Leaves the floor in an arc, body extended | Gravity physics; frames picked by vertical speed |
| Sleep | Curled, still, "z z z" rising and fading | 1 pose, gentle breathing scale, code-drawn Z particles |
| Groom | Seated, paw raised, tongue out, eyes shut | 3–4 frames at 5 fps |
| Watch cursor | Head turns left, up and right with the pointer | Pick a look frame from the pointer angle |
| Sparkle | Small yellow four-point star above the head | Code-drawn particle |
| Size | About 3 to 3.5 Dock icons wide | About 160 pt wide, user adjustable |

### 8.2 Not shown in the video

Clicking to pet, dragging, feeding, sounds, menus, multiple monitors and left-facing movement are never clearly demonstrated. Anything like this is an addition of ours.

## 9. Proposed architecture

**Stack:** Electron + TypeScript + Vite + HTML Canvas 2D. No UI framework, no backend, no network. It needs no Rust or Swift toolchain, so an agent has fewer setup failures. Tauri is a lighter alternative if app size matters more than build simplicity.

```
desktop-pets/
  AGENTS.md  PRD.md  ARCHITECTURE.md  ASSETS.md  TASKS.md  LOG.md
  photos/{stella,stufu}/          real photos (keep out of git)
  art/raw/{stella,stufu}/         generated sheets and strips
  assets/{stella,stufu}/          processed PNG frames + manifest.json
  scripts/slice.py                background removal and slicing
  src/main/                       windows, tray, cursor, settings
  src/preload/                    safe IPC bridge
  src/renderer/                   loop, cat, stateMachine, animator, physics, particles, hitTest
  tests/                          state machine and physics tests
```

### 9.1 Window

- One transparent window covering the primary display, with both cats drawn on one canvas. This makes cat-to-cat interaction simple.
- Flags: `transparent`, `frame: false`, `hasShadow: false`, `resizable: false`, `skipTaskbar`, `focusable: false`.
- `setAlwaysOnTop(true, 'screen-saver')`.
- macOS: `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })` and hide the app's Dock icon.
- Floor line: bottom of `screen.getPrimaryDisplay().workArea` (top of the Dock or taskbar). Recompute when display metrics change.

### 9.2 Click-through (critical)

The overlay must never block the user's work.

1. Start with `setIgnoreMouseEvents(true, { forward: true })` (the `forward` option works on macOS and Windows).
2. On pointer move, read the alpha of the drawn pixel under the pointer.
3. If alpha > 10, make the window clickable; otherwise click-through again.
4. Stay clickable for the whole of a drag.

### 9.3 Cursor tracking

The main process reads `screen.getCursorScreenPoint()` about 30 times a second and sends it to the renderer. This works even when the pointer is nowhere near the cat.

### 9.4 State machine

| State | Lasts | Next (weight) |
|---|---|---|
| idle | 3–8 s | walk 35, groom 20, watch 15, loaf 15, run 5, stretch 10 |
| walk | 3–10 s | idle 70, run 15, jump 15 |
| run | 1–3 s | walk 50, jump 30, idle 20 |
| jump | until landing | idle 60, walk 40 |
| groom | 3–6 s | idle 60, loaf 40 |
| watch | while pointer is within 300 pt | idle |
| loaf | 10–30 s | sleep 50, idle 50 |
| sleep | 30–120 s | stretch 100 |
| stretch | 2 s | idle 100 |
| dragged | while held | fall |
| fall | until landing | idle |

A click on a sleeping cat wakes it. All numbers live in one config file so they can be tuned.

### 9.5 Sprite manifest

```json
{
  "name": "stella",
  "displayHeight": 110,
  "anchor": [256, 480],
  "facing": "right",
  "animations": {
    "walk":  { "frames": ["walk_0.png","walk_1.png","walk_2.png","walk_3.png"], "fps": 8, "loop": true },
    "sleep": { "frames": ["sleep_0.png"], "fps": 1, "loop": true }
  }
}
```

Every frame is a 512×512 transparent PNG with the feet on the same baseline. Left-facing movement mirrors the right-facing frames.

## 10. Pitfalls to design against

| Pitfall | Prevention |
|---|---|
| Cat changes colour or markings between images | Attach the approved sheet and photos to every generation |
| Cat grows or shrinks between frames | One scale factor per strip, never fit each frame separately |
| Feet jitter | Align every grounded frame to one baseline |
| Uneven grid breaks slicing | Detect each drawing by its outline, not by fixed grid cells |
| White or coloured halo | Generate on a flat key colour, then trim the edge by 1 px |
| Hearts, "z" or yarn baked into art | Ask for none; draw effects in code |
| Mirroring moves a one-sided marking to the other side | Generate separate left frames, or accept it |
| Overlay blocks clicks | Test click-through first, before any animation work |
| High CPU use | Redraw only on change, throttle to 10 fps when asleep |
