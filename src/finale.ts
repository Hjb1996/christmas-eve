import { random } from './night'
import { rainDiameter, dropPosition, orbitPosition, orbitSeconds } from './motion.mjs'

const tau = 2 * Math.PI
const rng = random(918)
const palette = ['#fff3c9', '#ff99b5', '#ffd097', '#fff8f2']
const dust = Array.from({ length: 460 }, (_, i) => ({
  t: rng(),
  side: rng() - 0.5,
  phase: rng() * tau,
  r: 0.38 + rng() ** 3 * 1.34,
  color: palette[i % 4],
}))

export function finale(layer: HTMLElement, frame: HTMLImageElement) {
  const canvas = layer.querySelector('canvas')!
  const ctx = canvas.getContext('2d')!
  const flakes: HTMLElement[] = []
  let w = 0,
    h = 0,
    size = 0,
    diameter = 0,
    cx = 0,
    cy = 0
  function load(buttons: HTMLButtonElement[]) {
    for (const b of buttons) {
      const flake = document.createElement('div')
      flake.className = 'memory-flake'
      const photo = b.querySelector('img')!.cloneNode() as HTMLImageElement
      photo.className = 'flake-photo'
      flake.append(photo, frame.cloneNode())
      layer.append(flake)
      flakes.push(flake)
    }
  }

  function resize(anchor: DOMRect, raining: boolean) {
    w = canvas.clientWidth
    h = canvas.clientHeight
    const d = Math.min(2, devicePixelRatio, Math.sqrt(3000000 / (w * h)))
    canvas.width = Math.round(w * d)
    canvas.height = Math.round(h * d)
    ctx.setTransform(d, 0, 0, d, 0, 0)
    ctx.globalCompositeOperation = 'lighter'
    cx = anchor.left
    cy = anchor.top + anchor.height / 2
    diameter = anchor.height
    size = raining ? rainDiameter(diameter) : diameter * 0.222
    layer.style.setProperty('--flake-size', size + 'px')
  }

  function light(x: number, y: number, r: number, color: string, opacity: number) {
    ctx.globalAlpha = opacity
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(0.32, color + '67')
    g.addColorStop(1, color + '00')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  function speck(x: number, y: number, r: number, color: string, opacity: number) {
    ctx.globalAlpha = opacity
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
  }
  function place(node: HTMLElement, x: number, y: number, scale: number, opacity: number) {
    node.style.opacity = String(opacity)
    node.style.transform = `translate3d(${x - size / 2}px,${y - size / 2}px,0) scale(${scale})`
  }

  function rain(time: number) {
    ctx.clearRect(0, 0, w, h)
    for (const [i, flake] of flakes.entries()) {
      const item = dropPosition(i, time, w, h, size)
      flake.hidden = !item
      if (!item) continue
      const { x, y, tilt, progress, fade } = item
      place(flake, x, y, 1, 1)
      const length = Math.min(h * 0.5, size * (2 + progress * 0.86))
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(tilt)
      light(0, 0, size * 0.7, '#ff7397', 0.43)
      // Layer tapered ribbons to soften the tails and leave a trail of glowing dust.
      const glow = ctx.createLinearGradient(0, -length, 0, 0)
      glow.addColorStop(0, '#ffacc200')
      glow.addColorStop(0.52, '#ff668f88')
      glow.addColorStop(0.81, '#ffae70dd')
      glow.addColorStop(1, '#ffffdf')
      ctx.fillStyle = glow
      for (let n = 0; n < 14; n++) {
        const width = 0.009 + 0.29 * (n / 13) ** 2
        ctx.globalAlpha = fade * (n === 0 ? 0.85 : 0.023 + 0.16 * (1 - n / 13) ** 3)
        ctx.beginPath()
        ctx.moveTo(-width * size, 0)
        ctx.quadraticCurveTo(-width * size * 0.24, -length * 0.5, 0, -length)
        ctx.quadraticCurveTo(width * size * 0.24, -length * 0.5, width * size, 0)
        ctx.fill()
      }
      for (let j = 0; j < 65; j++) {
        const p = dust[(i * 47 + j) % dust.length]
        const t = (p.t + time * 0.52) % 1
        const dx = (p.side * (0.36 + 0.35 * t) + 0.052 * Math.sin(p.phase + t * 6)) * size
        const alpha = fade * (1 - t) * (0.79 + 0.21 * Math.cos(p.phase + time * 8))
        speck(dx, -size * 0.24 - length * t, p.r, p.color, alpha)
      }
      ctx.restore()
    }
  }

  function orbit(time: number, still: boolean) {
    ctx.clearRect(0, 0, w, h)
    const t = still ? 0 : time
    const alpha = still ? 1 : Math.max(0, Math.min(1, (time - 0.5) / 1.25))
    const radius = diameter * 0.396
    light(cx, cy, diameter * 0.42, '#ff659b', 0.1 * alpha)
    for (const p of dust) {
      const angle = tau * (p.t - t / orbitSeconds)
      const r = radius + diameter * (p.side ** 3 * 0.27 + 0.008 * Math.sin(angle * 3 + t))
      const glow = alpha * (0.54 + 0.38 * Math.sin(p.phase + t * 2.4))
      speck(
        cx + r * Math.cos(angle),
        cy + r * Math.sin(angle),
        p.r * Math.min(1.25, diameter / 415),
        p.color,
        glow
      )
    }
    for (const [i, flake] of flakes.entries()) {
      const p = orbitPosition(i, t, diameter, still)
      flake.hidden = false
      place(flake, cx + p.x, cy + p.y, p.scale, p.alpha)
      light(cx + p.x, cy + p.y, size * 0.66, '#ff8c9f', 0.26 * p.alpha)
    }
  }
  return { load, resize, rain, orbit }
}
