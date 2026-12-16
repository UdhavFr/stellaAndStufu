import { CONFIG } from '../shared/config'

export type ParticleKind = 'z' | 'heart' | 'sparkle'

export interface Particle {
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  scale: number
}

export class ParticleSystem {
  particles: Particle[] = []

  spawnZ(x: number, y: number): void {
    this.particles.push({
      kind: 'z',
      x,
      y,
      vx: 10,
      vy: -24,
      age: 0,
      life: CONFIG.particles.sleepZLifeSec,
      scale: 1
    })
  }

  spawnHeartBurst(x: number, y: number, rng: () => number = Math.random): void {
    for (let i = 0; i < CONFIG.particles.heartBurstCount; i++) {
      const spread = (rng() - 0.5) * 70
      this.particles.push({
        kind: 'heart',
        x: x + (rng() - 0.5) * 24,
        y: y + (rng() - 0.5) * 12,
        vx: spread,
        vy: -55 - rng() * 35,
        age: 0,
        life: CONFIG.particles.heartLifeSec,
        scale: 0.8 + rng() * 0.4
      })
    }
  }

  spawnSparkle(x: number, y: number): void {
    this.particles.push({
      kind: 'sparkle',
      x,
      y,
      vx: 0,
      vy: -12,
      age: 0,
      life: CONFIG.particles.sparkleLifeSec,
      scale: 1
    })
  }

  step(dt: number): boolean {
    if (this.particles.length === 0) return false
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.age += dt
      if (p.age >= p.life) {
        this.particles.splice(i, 1)
        continue
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.kind === 'z') {
        p.x += Math.sin(p.age * 4) * 12 * dt
      }
    }
    return true
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const t = Math.min(1, p.age / p.life)
      const alpha = 1 - t
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.translate(p.x, p.y)

      if (p.kind === 'z') {
        const size = Math.round(13 + t * 5)
        ctx.font = `700 ${size}px -apple-system, BlinkMacSystemFont, sans-serif`
        ctx.fillStyle = '#e8eef8'
        ctx.strokeStyle = 'rgba(40, 50, 75, 0.75)'
        ctx.lineWidth = 2.5
        ctx.strokeText('z', 0, 0)
        ctx.fillText('z', 0, 0)
      } else if (p.kind === 'heart') {
        const s = 7 * p.scale
        ctx.fillStyle = '#ff5b7f'
        ctx.strokeStyle = 'rgba(120, 20, 45, 0.6)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(0, s * 0.4)
        ctx.bezierCurveTo(-s, -s * 0.3, -s * 0.5, -s * 1.1, 0, -s * 0.4)
        ctx.bezierCurveTo(s * 0.5, -s * 1.1, s, -s * 0.3, 0, s * 0.4)
        ctx.fill()
        ctx.stroke()
      } else if (p.kind === 'sparkle') {
        const r = 7 * (1 - Math.abs(t - 0.5) * 1.2)
        ctx.fillStyle = '#ffe57f'
        ctx.strokeStyle = 'rgba(160, 110, 10, 0.6)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, -r)
        ctx.quadraticCurveTo(0, 0, r, 0)
        ctx.quadraticCurveTo(0, 0, 0, r)
        ctx.quadraticCurveTo(0, 0, -r, 0)
        ctx.quadraticCurveTo(0, 0, 0, -r)
        ctx.fill()
        ctx.stroke()
      }

      ctx.restore()
    }
  }
}
