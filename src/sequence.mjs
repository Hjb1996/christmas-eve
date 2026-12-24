// The nine photo ornaments sit on the tree's gold ribbon, from tip to base.
export const stops = [0.052, 0.15, 0.262, 0.38, 0.499, 0.613, 0.735, 0.851, 0.965]
export const timing = { guide: 0.82, flight: 1.9, burst: 0.86, open: 0.55, hold: 2 }
const launch = timing.guide
const impact = launch + timing.flight
const reveal = impact + timing.burst
const hold = reveal + timing.open
const end = hold + timing.hold
const clamp = (t) => Math.max(0, Math.min(1, t))

export class Sequence {
  index = 0
  paused = false
  shown = -1
  done = false
  manual = false
  constructor(reduced = false) {
    this.reduced = reduced
    this.time = reduced ? hold : 0
  }
  get frame() {
    const from = stops[this.index - 1] ?? 0
    const t = this.time
    const guide = clamp(t / launch)
    const phase =
      t < launch ? 'guide' : t < impact ? 'flight' : t < reveal ? 'burst' : t < hold ? 'open' : 'hold'
    return {
      phase,
      u: from + (stops[this.index] - from) * (0.5 - 0.5 * Math.cos(Math.PI * guide)),
      flight: t >= impact ? 1 : clamp((t - launch) / timing.flight),
      burstAge: t - impact,
      open: t >= hold ? 1 : clamp((t - reveal) / timing.open),
      fade: clamp(t / 0.32),
    }
  }
  // Thumbnails replay the launch. Arrow keys are for immediate, paused browsing.
  select(index, animate = false) {
    this.index = (index + stops.length) % stops.length
    this.manual = animate && !this.reduced
    this.time = this.manual ? launch : hold
    this.shown = this.manual ? -1 : this.index
    this.paused = !this.manual
    this.done = false
  }
  advance(dt) {
    if (this.paused || this.done) return
    // Avoid skipping an entire stage on return from an inactive tab.
    this.time += Math.min(0.2, dt)
    if (this.time >= reveal) this.shown = this.index
    if (this.manual && this.time >= hold) {
      this.time = hold
      this.manual = false
      this.paused = true
    }
    if (this.time >= end) {
      if (this.index === stops.length - 1) {
        this.done = true
        this.time = end
      } else {
        this.index++
        this.time = (this.reduced ? hold : 0) + (this.time - end)
        if (this.reduced) this.shown = this.index
      }
    }
  }
}
