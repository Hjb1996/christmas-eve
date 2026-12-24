import { random } from './night'
const tau = 2 * Math.PI
export const RADIUS = 0.37
export function ribbon(u: number) {
  return { angle: u * tau * 4.14 + 2.42, radius: 0.022 + 0.409 * u ** 0.86, height: 0.998 - 0.999 * u }
}
export function cloud() {
  const r = random(143),
    data: number[] = []
  const put = (x: number, y: number, z: number, s: number, h: number, opacity: number, type = 0) => {
    const a = r() * tau,
      l = Math.sqrt(r()) * 1.18
    const b = r() * tau,
      f = r() ** 0.1
    const hx = Math.sin(b) ** 3 * 0.45 * f,
      hy =
        (13 * Math.cos(b) - 5 * Math.cos(b * 2) - 2 * Math.cos(b * 3) - Math.cos(b * 4)) * 0.027 * f +
        0.59
    // Position, diameter and palette, brightness, sprite style, phase, scattered position, heart position.
    data.push(x, y, z, s, h, opacity, type, r(), Math.cos(a) * l * 1.35, 0.5 + Math.sin(a) * l, hx, hy)
  }
  const polar = (a: number, d: number, y: number, s: number, h: number, o: number, k = 0) =>
    put(Math.cos(a) * d, y, Math.sin(a) * d, s, h, o, k)
  // Nine whorls, tapered lateral shoots and snow tips.
  for (let j = 0; j < 9; j++) {
    const q = j / 9,
      outer = RADIUS * (q + 0.16) ** 0.8
    for (let b = 0; b < 40 + q * 28; b++) {
      const a = b * 2.399 + j,
        drop = 0.123 + r() * 0.05,
        len = outer * (0.73 + r() * 0.28)
      const y = 1.0 - q * 0.93 - 0.04 * r(),
        bend = (r() - 0.5) * 0.55
      for (let k = 0; k < 17; k++) {
        const f = k / 17,
          d = len * f,
          yy = y - drop * f + 0.018 * Math.sin(f * 6)
        const th = a + bend * f
        const color = r()
        for (let n = 0; n < 4; n++) {
          const u = r(),
            side = (n % 2 ? 1 : -1) * u
          polar(
            th + side * (0.093 + r() * 0.09),
            d + len * 0.076 * u,
            yy - u * 0.027 + 0.014 * r(),
            1.35 + r() ** 2 * 3.0,
            color < 0.09 ? 2 : color < 0.7 ? 0 : 1,
            0.23 + r() * 0.5 + f * 0.28
          )
        }
        if (r() < 0.09) polar(th, d, yy, 2 + r() * 2, r() < 0.28 ? 3 : 1, 0.92, 1)
      }
    }
  }
  // Sweeping ribbon. One sharp core with floating champagne dust.
  for (let i = 0; i < 9750; i++) {
    const v = r(),
      { angle: a, radius, height } = ribbon(v),
      w = 0.42 + v * 0.7
    const d = radius + (r() - 0.5) * 0.027 * w
    const y = height + (r() - 0.5) * w * (i % 3 ? 0.01 : 0.055)
    polar(a, d, y, 1 + r() ** 3 * 3.6, i % 9 ? 3 : 1, 0.44 + r() * 0.5)
    if (i % 12 === 0) polar(a, d, y, 16 + r() * 23, 4, 0.12, 2)
    if (i % 125 === 0) polar(a, d, y, 2 + r() * 3, 3, 1, 1)
    if (i % 4 === 0) polar(a, d + 0.015 * w, y - 0.021 * w, 1.25, 3, 0.85)
  }
  for (let i = 0; i < 950; i++) {
    const v = r(),
      a = r() * tau,
      d = 0.06 + 0.35 * v + r() ** 4 * 0.15
    polar(a, d, 1 - v, 1 + r() ** 6 * 5, r() < 0.35 ? 3 : 0, 0.2 + r() * 0.76)
  }
  // Floating glass heart at the tip.
  for (let i = 0; i < 1750; i++) {
    const a = r() * tau,
      k = i % 4 ? 1 - r() * 0.07 : r()
    put(
      k * 0.066 * Math.sin(a) ** 3,
      1.093 +
        k * 0.0039 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)),
      0.02,
      1 + r() * 1.3,
      i % 2 ? 0 : 1,
      0.76
    )
  }
  for (const [x, y] of [
    [-0.054, 1.126],
    [0.05, 1.137],
    [0, 1.022],
  ]) {
    put(x, y, 0, 4, 3, 1, 1)
    put(x, y, 0, 32, 4, 0.35, 2)
  }
  // Perspective floor sparkles
  for (let i = 0; i < 3000; i++) {
    const a = r() * tau,
      d = 0.34 + r() ** 1.6 * 0.31
    put(
      d * Math.cos(a),
      -0.04 + Math.sin(a) * d * 0.128 + r() * 0.009,
      0,
      0.5 + r() * 2,
      i % 4 ? 0 : 3,
      r() * 0.73,
      3
    )
  }
  return new Float32Array(data)
}
