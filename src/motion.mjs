const turn = 2 * Math.PI
export const orbitSeconds = 24
export const thumbnailDiameter = (treeSize) => Math.min(64, Math.max(23, treeSize * 0.123))
// The photo fills 60.1% of the width of its six-point frame.
export const rainDiameter = (treeSize) => (thumbnailDiameter(treeSize) * 2) / 0.601

// Alternate sides across the screen so successive drops clear each other on a phone.
// Each entry is the horizontal lane, release time and flight duration in seconds.
const drops = [
  [0.42, 0, 3.04],
  [0.94, 0.32, 3.17],
  [0.04, 0.54, 3.08],
  [0.65, 0.94, 2.96],
  [0.26, 1.33, 3.23],
  [0.86, 1.59, 3.07],
  [0.5, 2.02, 3.25],
  [0.04, 2.38, 3.12],
  [0.73, 2.72, 3.02],
]
const tailTime = 0.36
export const rainSeconds = Math.max(...drops.map(([, start, duration]) => start + duration)) + tailTime
export function dropPosition(index, time, w, h, size) {
  const [lane, start, duration] = drops[index]
  const t = (time - start) / duration
  if (t < 0 || time >= start + duration + tailTime) return null
  const progress = t * (0.7 + 0.3 * t)
  const margin = size * 0.49
  const drift = Math.min(w * 0.072, h * 0.105)
  const x = margin + lane * (w - 2 * margin - drift) + drift * (1 - progress)
  const y = -size * 0.58 + progress * (h + size * 1.16)
  const fade = Math.min(1, (start + duration + tailTime - time) / tailTime)
  return { x, y, tilt: Math.atan2(drift, h + size * 1.16), progress, fade }
}

// In screen coordinates y increases downwards, so decreasing angles rotate left.
export function orbitPosition(index, time, diameter, still = false) {
  const f = still ? 1 : Math.max(0, Math.min(1, (time - 0.36 - index * 0.055) / 1.25))
  const ease = 1 - (1 - f) ** 3
  const angle = turn * (index / 9 - (still ? 0 : time / orbitSeconds)) - Math.PI / 2 + 0.72 * (1 - ease)
  const radius = diameter * 0.396 * (0.45 + 0.55 * ease)
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
    scale: ease,
    alpha: Math.min(1, f * 2),
  }
}
