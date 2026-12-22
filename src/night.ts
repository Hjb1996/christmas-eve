export function random(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
const tau = Math.PI * 2
export function night(canvas: HTMLCanvasElement, snow: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!,
    c = snow.getContext('2d')!
  let w = 0,
    h = 0
  const rng = random(42)
  const flakes = Array.from({ length: 240 }, () => [rng(), rng(), rng() ** 3, rng() * tau])
  function resize() {
    const R = random(3652),
      d = Math.min(2, devicePixelRatio)
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = snow.width = w * d
    canvas.height = snow.height = h * d
    ctx.scale(d, d)
    c.scale(d, d)
    const fill = (color: string | CanvasGradient) => {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, w, h)
    }
    const bg = ctx.createLinearGradient(0, 0, 0, h)
    ;['#050719', '#10122c', '#292044', '#704365', '#201938'].forEach((color, i) =>
      bg.addColorStop([0, 0.38, 0.65, 0.84, 1][i], color)
    )
    fill(bg)
    const glow = (x: number, y: number, r: number, color: string) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, color)
      g.addColorStop(1, 'transparent')
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
    const cx = w * (w / h < 1 ? 0.5 : 0.7)
    glow(cx, h * 0.61, h * 0.67, '#b8467544')
    glow(cx, h * 0.83, h * 0.46, '#ffb994b0')
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 120; i++) {
      const x = R() * w,
        y = 0.86 * h - 0.44 * x + (R() - 0.5) * h * 0.27
      glow(x, y, (0.025 + R() * 0.155) * h, i % 2 ? '#88497909' : '#6566da0b')
    }
    for (let i = 0; i < (w * h) / 460; i++) {
      const x = R() * w,
        y = R() * h * 0.88,
        s = R() ** 9
      ctx.globalAlpha = R() * 0.6 + 0.19
      if (s > 0.78) glow(x, y, 7 + s * 4, '#ffb0965a')
      ctx.fillStyle = i % 4 ? '#ffeade' : '#f7a3bc'
      ctx.beginPath()
      ctx.arc(x, y, 0.28 + s * 1.04, 0, tau)
      ctx.fill()
      if (s > 0.94) {
        ctx.fillRect(x - 0.33, y - 5, 0.66, 10)
        ctx.fillRect(x - 3, y - 0.33, 6, 0.66)
      }
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    // Snow banks in the valley and distant spruce silhouettes.
    for (let layer = 0; layer < 5; layer++) {
      const bank = (x: number) =>
        h *
        (0.825 +
          0.035 * layer +
          0.018 * Math.sin((x / w) * 9 + layer * 2) -
          0.07 * Math.cos((x / w) * tau) * (1 - layer / 6))
      const color = ['#584165', '#3a2e52', '#251f40', '#171637', '#0e1027'][layer]
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w + 2; x += 2) ctx.lineTo(x, bank(x))
      ctx.lineTo(w, h)
      ctx.fill()
      for (let x = 0; x < w; x += 2 + R() * (3 + layer * 2)) {
        const y = bank(x) + 3
        const size = (0.018 + 0.019 * layer) * h * (0.25 + R()) * (0.18 + Math.abs(x / w - 0.55) * 2)
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.moveTo(x, y - size)
        for (let i = 0; i < 9; i++) {
          const half = size * (i + 1) * 0.021
          for (const dir of [-1, 1]) {
            ctx.moveTo(x, y - size + i * size * 0.098)
            ctx.lineTo(x + dir * half * (0.8 + R() * 0.36), y - size + i * size * 0.095 + 0.25 * size)
            ctx.lineTo(x, y - size + i * size * 0.095 + 0.2 * size)
          }
        }
        ctx.fill()
      }
    }
    const haze = ctx.createLinearGradient(0, h * 0.77, 0, h)
    haze.addColorStop(0, '#0c0b1b00')
    haze.addColorStop(1, '#07081bf5')
    fill(haze)
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < w * 0.13; i++) {
      const x = R() * w,
        y = h * (0.85 + R() * 0.08) + h * 0.014 * Math.sin((x / w) * 12)
      glow(x, y, R() * 9 + 3, '#fd874a37')
      glow(x, y, 1 + R() * 1.5, '#ffd585ee')
    }
    for (let i = 0; i < 36; i++) {
      const x = R() * w,
        y = R() * h
      if (x > w * 0.14 && x < w * 0.87 && y < h * 0.93) continue
      glow(x, y, 10 + R() * 48, '#ffbd7d33')
    }
  }
  resize()
  return {
    resize,
    draw(t: number) {
      c.clearRect(0, 0, w, h)
      for (const [x, y, z, p] of flakes.slice(0, w < 600 ? 100 : 240)) {
        const px = x * w + Math.cos(t * 0.38 + p) * 24,
          py = ((y * (h + 16) + t * (6 + z * 19)) % (h + 16)) - 8
        c.fillStyle = 'rgba(255,244,239,' + (0.16 + z * 0.5 + 0.12 * Math.sin(p + t)) + ')'
        c.beginPath()
        c.arc(px, py, 0.5 + z * 1.65, 0, tau)
        c.fill()
      }
    },
  }
}
