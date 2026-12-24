import { ribbon } from './points'
import { random } from './night'
import { thumbnailDiameter } from './motion.mjs'
import { stops, type Sequence } from './sequence.mjs'

type Point = { x: number; y: number }
type Tree = Point & { size: number; angle: number }
const palette = ['#ff688e', '#ffb1c5', '#ffe3ae', '#ff954d', '#ffe3ae']
function position(tree: Tree, u: number) {
  const { angle, radius, height } = ribbon(u)
  const a = angle + tree.angle
  return {
    x: tree.x + tree.size * radius * Math.cos(a),
    y: tree.y - tree.size * (height + 0.094 * radius * Math.sin(a)),
  }
}

// All particles are sampled once. Position is a function of time, including when paused.
const seed = random(124)
const dust = Array.from({ length: 175 }, () => ({
  along: seed(),
  side: seed() - 0.5,
  fall: seed(),
  color: palette[Math.floor(seed() * palette.length)],
}))
const sparks = Array.from({ length: 131 }, (_, i) => {
  const inner = i >= 63
  const gold = i >= 99
  const angle = i * 2.399963 + seed() * 0.05
  const speed = gold ? 0.07 + seed() * 0.18 : (inner ? 0.17 : 0.35) + seed() * 0.17
  return {
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    delay: gold ? 0.31 + seed() * 0.07 : inner ? 0.08 + seed() * 0.08 : seed() * 0.04,
    life: gold ? 0.7 + seed() * 0.24 : 0.84 + seed() * 0.46,
    radius: 1.22 + seed() * 1.22,
    color: gold ? (i % 2 ? '#ffcf73' : '#fff2bf') : palette[(i + (inner ? 2 : 0)) % palette.length],
  }
})

export function lighting(
  canvas: HTMLCanvasElement,
  tree: Tree,
  nodes: HTMLElement[],
  mount: HTMLElement
) {
  const ctx = canvas.getContext('2d')!
  let target: Point = { x: 0, y: 0 },
    w = 0,
    h = 0,
    frameSize = 0,
    unit = 1
  function resize() {
    const bounds = mount.getBoundingClientRect()
    frameSize = bounds.width
    target = { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 }
    w = canvas.clientWidth
    h = canvas.clientHeight
    const scale = Math.min(2, devicePixelRatio)
    canvas.width = w * scale
    canvas.height = h * scale
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'
    unit = Math.max(0.8, Math.min(1.5, tree.size / 420))
    const diameter = thumbnailDiameter(tree.size)
    canvas.parentElement!.style.setProperty('--diameter', diameter + 'px')
  }

  function dot(x: number, y: number, r: number, color: string, alpha = 1) {
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  function halo(x: number, y: number, r: number, color: string, alpha = 1) {
    const fill = ctx.createRadialGradient(x, y, 0, x, y, r)
    fill.addColorStop(0, color)
    fill.addColorStop(0.22, color + '97')
    fill.addColorStop(1, color + '00')
    ctx.globalAlpha = alpha
    ctx.fillStyle = fill
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function line(a: Point, b: Point, width: number, color: string, alpha: number) {
    ctx.globalAlpha = alpha
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
  }

  function fly(start: Point, t: number, after: number) {
    const dx = target.x - start.x,
      dy = target.y - start.y
    const lift = Math.min(h * 0.195, Math.hypot(dx, dy) * 0.43, Math.min(start.y, target.y) * 0.74)
    const path = (p: number) => {
      const bend = 4 * p * (1 - p)
      return { x: start.x + dx * p + Math.min(0, dy) * 0.16 * bend, y: start.y + dy * p - lift * bend }
    }
    const progress = t * (0.58 + t * (0.94 - 0.52 * t))
    const head = path(progress)
    const fade = Math.max(0, 1 - after / 0.43)
    // A moving, tapered tail. It dissipates from the launch end after impact.
    let last = head
    for (let i = 1; i <= 44; i++) {
      const f = progress - i * 0.014
      if (f < 0) break
      const p = path(f)
      const k = (1 - i / 45) * fade
      line(last, p, unit * (1 + 17 * k), '#fe4d86', 0.13 * k * k)
      line(last, p, unit * (0.6 + 7 * k), '#ff9e64', 0.39 * k * k)
      line(last, p, unit * (0.35 + 3.1 * k), '#fff1c8', k * k)
      last = p
    }
    for (const mote of dust) {
      const age = progress - mote.along + after * 0.7
      if (mote.along > progress || age > 0.66) continue
      const p = path(mote.along)
      const spread = Math.sqrt(age) * unit
      const x = p.x + Math.cos(mote.along * 300) * spread * 19
      const y = p.y + mote.side * spread * 65 + age * age * unit * 57
      const alpha = (1 - age / 0.66) * (0.65 + 0.35 * Math.cos(age * 29 + mote.fall * 55)) * fade
      dot(x, y, unit * (0.62 + 1.25 * mote.fall), mote.color, alpha)
    }
    if (after > 0) return
    const r = unit * (1 + 0.09 * Math.cos(24 * t))
    halo(head.x, head.y, 47 * r, '#ff5f8c', 0.65)
    halo(head.x, head.y, 22 * r, '#ffbc63')
    halo(head.x, head.y, 11 * r, '#fff5bf')
    dot(head.x, head.y, 5.1 * r, '#fffdf4')
  }

  function burst(age: number, index: number) {
    const { x, y } = target
    const size = Math.min(frameSize, w * 0.57, h * 0.66)
    const flash = Math.max(0, 1 - age / 0.4)
    const core = Math.max(0, 1 - Math.abs(age - 0.36) / 0.4)
    halo(x, y, size * 0.56, '#ff6693', 0.4 * Math.max(0, 1 - age))
    halo(x, y, size * 0.21, '#ffa459', core * 0.54)
    halo(x, y, size * 0.048, '#fff4ba', core)
    if (flash > 0) {
      halo(x, y, size * (0.12 + age * 0.66), '#ffaf5d', flash)
      halo(x, y, size * 0.12, '#fff1ca', flash)
    }
    const c = Math.cos(index * 0.72),
      s = Math.sin(index * 0.72)
    for (const spark of sparks) {
      const a = age - spark.delay
      if (a < 0 || a >= spark.life) continue
      const f = a / spark.life
      const vx = (spark.vx * c - spark.vy * s) * size
      const vy = (spark.vy * c + spark.vx * s) * size
      // The sparks slow down as they expand; gravity bends the trails downwards.
      const at = (t: number) => {
        const d = 1 - Math.exp(-3.65 * t)
        return { x: x + vx * d, y: y + vy * d + size * 0.128 * t * t }
      }
      const head = at(a)
      const alpha = Math.min(1, (1 - f) * 2.1)
      let next = head
      for (let i = 1; i <= 8; i++) {
        const p = at(Math.max(0, a - i * 0.051))
        const k = 1 - i / 9
        line(next, p, unit * spark.radius * k, spark.color, k * alpha)
        next = p
        if (a <= i * 0.051) break
        if (i % 2 === 0)
          dot(p.x, p.y, unit * 0.9, spark.color, alpha * (0.5 + 0.48 * Math.sin(i * 26 + a * 29 + vx)))
      }
      const flicker = 0.75 + 0.25 * Math.cos(vx + 37 * a)
      const r = unit * spark.radius * (1 - f * 0.56)
      dot(head.x, head.y, 3.3 * r, spark.color, alpha * 0.13)
      dot(head.x, head.y, 1.28 * r, spark.color, alpha * flicker)
      dot(head.x, head.y, r * 0.7, '#fffbe1', alpha * flicker)
    }
  }

  function draw(index: number, frame: Sequence['frame'], reduced: boolean) {
    const { u, phase, flight, burstAge } = frame
    ctx.clearRect(0, 0, w, h)
    for (const [i, el] of nodes.entries()) {
      const { x, y } = position(tree, stops[i])
      el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`
      el.classList.toggle('active', i === index && phase !== 'guide')
    }
    if (reduced || phase === 'hold') return
    const p = position(tree, u)
    if (phase === 'guide') {
      halo(p.x, p.y, 14 * unit, '#ffba68')
      dot(p.x, p.y, 2.6 * unit, '#fff9df')
    } else {
      if (burstAge < 0.43) fly(p, flight, Math.max(0, burstAge))
      if (burstAge >= 0) burst(burstAge, index)
    }
    ctx.globalAlpha = 1
  }
  return { resize, draw }
}
