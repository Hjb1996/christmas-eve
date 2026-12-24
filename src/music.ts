// Original music-box waltz. Schedule notes on the audio clock to avoid animation jitter.
const melody = [
  [76, 79, 83, 0, 81, 79],
  [74, 0, 71, 74, 79, 0],
  [72, 76, 79, 0, 76, 72],
  [71, 0, 67, 0, 0, 0],
  [69, 72, 76, 79, 81, 0],
  [79, 0, 76, 74, 71, 0],
  [69, 71, 74, 76, 74, 0],
  [67, 0, 0, 0, 71, 74],
  [79, 0, 83, 86, 83, 0],
  [81, 79, 76, 0, 74, 0],
  [72, 76, 81, 0, 79, 76],
  [74, 0, 71, 0, 67, 0],
  [69, 0, 72, 76, 74, 72],
  [71, 74, 79, 83, 81, 79],
  [76, 0, 74, 0, 71, 74],
  [79, 0, 0, 0, 0, 0],
]
const bass = [52, 47, 48, 43, 45, 47, 50, 43, 43, 52, 48, 47, 45, 43, 50, 43]
export function player(btn: HTMLButtonElement) {
  let ctx: AudioContext | undefined,
    output: GainNode,
    timer = 0,
    step = 0,
    next = 0,
    enabled = true,
    request = 0
  function tone(n: number, t: number, len: number, amp: number) {
    const ac = ctx!
    const osc = ac.createOscillator(),
      gain = ac.createGain()
    osc.frequency.value = 440 * 2 ** ((n - 69) / 12)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(amp, t + 0.018)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
    osc.connect(gain)
    gain.connect(output)
    osc.start(t)
    osc.stop(t + len + 0.05)
  }
  function play() {
    if (!ctx) return
    next = Math.max(next, ctx.currentTime)
    while (next < ctx.currentTime + 0.6) {
      const bar = Math.floor(step / 6) % 16,
        j = step % 6,
        n = melody[bar][j]
      if (n) {
        tone(n, next, 2.3, 0.095)
        tone(n + 12, next, 0.94, 0.032)
        tone(n + 19, next, 0.33, 0.01)
      }
      if (j % 2 === 0) tone(bass[bar] + [0, 7, 12][j / 2], next, 2.6, 0.061)
      step++
      next += 0.267
    }
  }
  function render() {
    btn.setAttribute('aria-pressed', String(enabled))
    btn.setAttribute('aria-label', enabled ? '关闭音乐' : '播放音乐')
    document.querySelector('#sound-label')!.textContent = enabled ? '音乐开' : '音乐关'
  }
  function stop() {
    request++
    enabled = false
    window.clearInterval(timer)
    timer = 0
    void ctx?.suspend().catch(() => {})
    render()
  }
  // An autoplay request may still be pending when a tap unlocks audio.
  // Only the latest request may start the scheduler.
  async function start(fromGesture = false) {
    btn.hidden = false
    if (!enabled || (timer && ctx?.state === 'running')) return
    const id = ++request
    try {
      if (!ctx) {
        ctx = new AudioContext()
        output = ctx.createGain()
        output.connect(ctx.destination)
      }
      await ctx.resume()
      if (!enabled) {
        await ctx.suspend()
        return
      }
      if (id !== request || timer) return
      next = ctx.currentTime + 0.03
      play()
      timer = window.setInterval(play, 240)
    } catch {
      if (id === request && fromGesture) stop()
    }
  }
  btn.onclick = () => {
    if (enabled) return stop()
    enabled = true
    render()
    void start(true)
  }
  return start
}
