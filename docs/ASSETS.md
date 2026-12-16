# Art Guide: Stella and Stufu

The app runs on placeholder cats until this art is ready.

## 1. Photos
Save to `photos/stella/` and `photos/stufu/`, 8 to 12 each:
face straight on; left side standing; right side standing; from behind; from above;
sitting facing you; loaf or lying; curled asleep; close-up of eyes and nose; any
signature pose. Also one photo of both together, for relative size.

Soft daylight, no flash or portrait blur, plain contrasting background, one cat per
photo, camera at the cat's eye level, whole body including paws and tail.

## 2. Trait sheets

### Stella
- Size compared with Stufu:
- Fur length and base colour:
- Pattern and where:
- One-sided markings:
- Eye, nose and paw colour:
- Tail:
- Collar:
- Energy (0–1):        Affection (0–1):
- Habits:

### Stufu
- Size compared with Stella:
- Fur length and base colour:
- Pattern and where:
- One-sided markings:
- Eye, nose and paw colour:
- Tail:
- Collar:
- Energy (0–1):        Affection (0–1):
- Habits:

## 3. Master sheet (one new chat per cat)
Attach that cat's photos.

```
Attached are photos of my cat, {NAME}. Create a character sheet that looks exactly
like this cat. It will be cut into sprites for a desktop pet app.
Traits to keep identical in every drawing: {TRAITS}
Style: detailed painted game sprite, soft fur shading, thin dark outline.
Layout: 4 columns x 3 rows, one full cat per cell, wide gaps, nothing touching.
Poses: standing side view facing right; walking; running; sitting front; sitting
side; loaf; curled asleep; grooming a paw; stretching; playing; looking up; startled.
Background: one flat solid magenta #FF00FF, no gradient, floor or shadows.
No text, labels, hearts, letters, toys or effects.
```

Ask for corrections until it is clearly your cat. Save as
`art/raw/{name}/master.png`. It is a reference only and is not sliced.

## 4. Animation strips
In the same chat, attach the master sheet again and send one request per row:

```
Using the master sheet and photos, draw {NAME} {ACTION} as {N} frames in one
horizontal row, evenly spaced, in order, with clear gaps. {VIEW}. Same size,
proportions, markings and ground line in every frame. Flat solid magenta #FF00FF
background. No shadows, text or effects.
```

| Save as | N | Action | View | Priority |
|---|---|---|---|---|
| `idle.png` | 2 | sitting with eyes open, then blinking | Side view facing right | 1 |
| `walk.png` | 6 | walking, one full step cycle | Side view facing right | 1 |
| `sleep.png` | 1 | curled up asleep | Side view facing right | 1 |
| `run.png` | 4 | galloping: gathered, push off, stretched, landing | Side view facing right | 2 |
| `jump.png` | 4 | crouching, rising, falling, landing | Side view facing right | 2 |
| `groom.png` | 4 | licking a front paw with eyes closed | Side view facing right | 2 |
| `look.png` | 5 | sitting, looking left, up-left, up, up-right, right | Front view | 2 |
| `greet.png` | 2 | leaning forward to touch noses, tail up | Side view facing right | 3 |
| `swat.png` | 2 | playfully batting with one paw | Side view facing right | 3 |
| `startled.png` | 1 | startled, back arched, tail puffed | Side view facing right | 3 |
| `loaf.png` | 1 | resting as a loaf | Side view facing right | 3 |
| `stretch.png` | 2 | doing a play bow stretch | Side view facing right | 3 |
| `held.png` | 1 | hanging relaxed as if picked up | Side view facing right | 3 |

That is 35 frames per cat. Priority 1 is enough for a first real-cat build.

**Optional pair art:** attach both master sheets and ask for Stella and Stufu curled
asleep together as one drawing on magenta. Save as `art/raw/pair/cuddle.png`.

If a cat or collar is pink or purple, use bright green `#00FF00` instead, provided
nothing on the cat is green (check the eyes).

## 5. Process the art
```
python3 -m venv .venv && source .venv/bin/activate
pip install -r scripts/requirements.txt
python3 scripts/slice.py stella
python3 scripts/slice.py stufu
python3 scripts/slice.py pair      # only if you made pair art
```
Restart the app and open Animation preview.

The first real run removes that cat's placeholders, so animations you have not drawn
yet use fallbacks.

## 6. Quality check
- [ ] Same colours and markings in every animation
- [ ] The script found the expected number of drawings (no warnings)
- [ ] No coloured fringe
- [ ] Size steady between animations; if not, add `art/raw/{name}/adjust.json`,
      for example `{"walk": 1.08}`, and run again
- [ ] Legs move believably. If 6 walk frames fail, ask for 4
- [ ] Relative size of the two cats is right; adjust their display scale in the config
