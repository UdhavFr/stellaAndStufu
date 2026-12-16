import { loadCatAssets, type LoadedCatAssets } from './assets'

interface PreviewCard {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  assets: LoadedCatAssets
  animName: string
  frames: string[]
  fps: number
}

const rootEl = document.getElementById('root') as HTMLElement
const themeBtn = document.getElementById('toggle-theme') as HTMLButtonElement
const anchorBtn = document.getElementById('toggle-anchor') as HTMLButtonElement

let showAnchor = false
const cards: PreviewCard[] = []

themeBtn.addEventListener('click', () => {
  const dark = document.body.classList.toggle('dark')
  themeBtn.textContent = dark ? 'Switch to Light' : 'Switch to Dark'
})

anchorBtn.addEventListener('click', () => {
  showAnchor = !showAnchor
  anchorBtn.textContent = showAnchor ? 'Hide Anchor' : 'Show Anchor'
})

function buildSection(title: string, assets: LoadedCatAssets): HTMLElement {
  const section = document.createElement('section')
  const h2 = document.createElement('h2')
  h2.textContent = assets.missing ? `${title} (missing)` : title
  section.appendChild(h2)

  const grid = document.createElement('div')
  grid.className = 'grid'

  const animEntries = Object.entries(assets.manifest.animations)
  for (const [animName, def] of animEntries) {
    const card = document.createElement('div')
    card.className = 'card'

    const canvas = document.createElement('canvas')
    canvas.width = 300
    canvas.height = 300
    const ctx = canvas.getContext('2d')!
    card.appendChild(canvas)

    const meta = document.createElement('div')
    meta.className = 'meta'
    const nameEl = document.createElement('span')
    nameEl.className = 'title'
    nameEl.textContent = animName
    const infoEl = document.createElement('span')
    infoEl.textContent = `${def.frames.length}f @ ${def.fps}fps`
    meta.appendChild(nameEl)
    meta.appendChild(infoEl)
    card.appendChild(meta)

    grid.appendChild(card)
    cards.push({
      canvas,
      ctx,
      assets,
      animName,
      frames: def.frames,
      fps: def.fps > 0 ? def.fps : 1
    })
  }

  section.appendChild(grid)
  return section
}

async function init(): Promise<void> {
  const [stella, stufu, pair] = await Promise.all([
    loadCatAssets('stella'),
    loadCatAssets('stufu'),
    loadCatAssets('pair')
  ])

  rootEl.innerHTML = ''
  rootEl.appendChild(buildSection('Stella', stella))
  rootEl.appendChild(buildSection('Stufu', stufu))
  rootEl.appendChild(buildSection('Pair', pair))
}

function render(now: number): void {
  const tSec = now / 1000
  for (const card of cards) {
    const { ctx, canvas, assets, frames, fps } = card
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (frames.length === 0) continue

    const idx = Math.floor(tSec * fps) % frames.length
    const frame = assets.frames.get(frames[idx])
    if (!frame) continue

    const [cw, ch] = assets.manifest.canvas
    const scale = Math.min(canvas.width / cw, canvas.height / ch)
    const dw = frame.width * scale
    const dh = frame.height * scale
    const ox = (canvas.width - dw) / 2
    const oy = (canvas.height - dh) / 2
    ctx.drawImage(frame.image, ox, oy, dw, dh)

    if (showAnchor) {
      const [ax, ay] = assets.manifest.anchor
      const px = ox + ax * scale
      const py = oy + ay * scale
      ctx.strokeStyle = '#ff4d6d'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(px - 8, py)
      ctx.lineTo(px + 8, py)
      ctx.moveTo(px, py - 8)
      ctx.lineTo(px, py + 8)
      ctx.stroke()
    }
  }
  requestAnimationFrame(render)
}

void init()
requestAnimationFrame(render)
