import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  dropPosition,
  rainDiameter,
  rainSeconds,
  thumbnailDiameter,
  orbitPosition,
  orbitSeconds,
} from '../src/motion.mjs'

const indices = Array.from({ length: 9 }, (_, i) => i)
test('Nine double-size photos fall top to bottom, spaced apart on mobile and desktop', () => {
  for (const [w, h] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [768, 1024],
    [1366, 768],
    [1920, 1080],
  ]) {
    const treeSize = w <= h ? Math.min(w * 0.65, h * 0.36) : Math.min(w * 0.42, h * 0.6)
    const size = rainDiameter(treeSize)
    assert.ok(Math.abs(size * 0.601 - 2 * thumbnailDiameter(treeSize)) < 0.001)
    const lastY = []
    for (let t = 0; t < rainSeconds; t += 0.025) {
      const visible = []
      for (const i of indices) {
        const p = dropPosition(i, t, w, h, size)
        if (!p) continue
        assert.ok(lastY[i] == null ? p.y < 0 : p.y > lastY[i])
        lastY[i] = p.y
        if (p.y < 0 || p.y > h) continue
        for (const q of visible) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > size)
        visible.push(p)
      }
    }
    for (const i of indices) {
      assert.ok(lastY[i] > h)
      assert.equal(dropPosition(i, rainSeconds, w, h, size), null)
    }
  }
})

test('Nine evenly spaced frames orbit counterclockwise, with a static reduced-motion layout', () => {
  const d = 400
  for (const i of indices) {
    const a = orbitPosition(i, 3, d)
    const b = orbitPosition(i, 3.1, d)
    const c = orbitPosition(i, 3 + orbitSeconds, d)
    const next = orbitPosition((i + 1) % 9, 3, d)
    assert.ok(a.x * b.y - a.y * b.x < 0)
    assert.ok(Math.hypot(a.x - c.x, a.y - c.y) < 0.001)
    assert.ok(Math.hypot(a.x - next.x, a.y - next.y) > d * 0.222)
    assert.deepEqual(orbitPosition(i, 0, d, true), orbitPosition(i, 5, d, true))
  }
})
