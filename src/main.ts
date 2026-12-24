import './style.css'
import './snow-frame.css'
import './finale.css'
import { finale } from './finale'
import { rainSeconds } from './motion.mjs'
import { lighting } from './meteor'
import { Sequence } from './sequence.mjs'
import { gsap } from 'gsap'
import { night } from './night'
import { makeTree } from './tree'
import { player } from './music'
import { gifts } from './gift'
import { demo, type Gift } from './demo'
import { unlock } from './vault.mjs'
import { detailLoader } from './details'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
const mobile = matchMedia('(pointer: coarse), (max-width: 760px)').matches
const sky = night($('night'), $('snow'))
const tree = makeTree($('tree')),
  v = tree.state
const startMusic = player($('sound'))
const album = $<HTMLDialogElement>('viewer'),
  photo = $<HTMLImageElement>('photo')
const boxes = $<HTMLButtonElement>('boxes'),
  start = $<HTMLButtonElement>('start')
boxes.innerHTML = gifts()
type Mode = 'cover' | 'intro' | 'tree' | 'wall' | 'rain' | 'letter'
let mode: Mode = 'cover',
  gift: Gift,
  current = 0,
  viewing = false,
  ready = false
const file = document.querySelector<HTMLMetaElement>('meta[name=gift-file]')?.content
let details: ReturnType<typeof detailLoader> | undefined
const storage = 'xmas-seen-' + (file || 'demo')
let seen = new Set<number>()
try {
  seen = new Set(
    JSON.parse(localStorage.getItem(storage) || '[]').filter(
      (n: number) => Number.isInteger(n) && n >= 0 && n < 9
    )
  )
} catch {}
const balls: HTMLButtonElement[] = [],
  tiles: HTMLButtonElement[] = []
let sequence = new Sequence(reduced)
const mount = $('mount')
const legend = document.querySelector<HTMLElement>('.legend')!
const filigree = document.querySelector<HTMLImageElement>('.filigree')!
const ending = finale($('finale'), filigree)
let endingTime = 0
const crystal = $<HTMLButtonElement>('crystal')
const light = lighting($('meteor'), v, balls, mount)

function transport() {
  const { done, paused } = sequence
  $('effects').hidden = !sequence.reduced
  $('playback').setAttribute('aria-label', done ? '重播' : paused ? '继续播放' : '暂停')
  $('playback')
    .querySelector('use')!
    .setAttribute('href', done ? '#replay' : paused ? '#play' : '#pause')
}
function mark(i: number) {
  if (seen.has(i)) return
  seen.add(i)
  try {
    localStorage.setItem(storage, JSON.stringify([...seen]))
  } catch {}
  update()
}
// Thumbnails are only for small ornaments. Never stretch one into a portrait.
function renderDetail(i: number, image: HTMLImageElement, status: HTMLElement) {
  const memory = gift.memories[i]
  const url = details ? details.get(i) : memory.src
  image.hidden = !url
  status.hidden = !!url
  if (url) {
    image.alt = memory.when
    image.src = url
    mark(i)
  } else {
    image.removeAttribute('src')
    const failed = details?.failed(i)
    status.textContent = failed ? '加载失败，点此重试' : '照片加载中…'
    if (status instanceof HTMLButtonElement) status.disabled = !failed
  }
}
const portrait = $<HTMLImageElement>('portrait')
function detailChanged(i: number) {
  const url = details?.get(i)
  if (url) tiles[i].querySelector('img')!.src = url
  if (sequence.shown === i) renderDetail(i, portrait, $('stage-status'))
  if (viewing && current === i) renderDetail(i, photo, $('photo-status'))
}
function reveal() {
  const i = sequence.shown
  const memory = gift.memories[i]
  details?.request(i)
  renderDetail(i, portrait, $('stage-status'))
  $('step').textContent = '0' + (i + 1) + ' / 09'
  $('line').textContent = memory.words || memory.when
}

// Keep the frame, caption, and particle effects on the same clock.
function present() {
  const frame = sequence.frame
  const { phase, open, fade } = frame
  const leaving = phase === 'guide' && sequence.shown >= 0
  const waiting = sequence.shown >= 0 && portrait.hidden
  const alpha = waiting ? 1 : leaving ? 1 - fade : Math.min(1, open * 1.8)
  mount.style.opacity = legend.style.opacity = String(alpha)
  crystal.disabled = waiting ? !details?.failed(sequence.shown) : phase !== 'hold' || sequence.shown < 0
  if (alpha > 0) {
    const remaining = waiting || leaving ? 0 : (1 - open) ** 3
    crystal.style.transform = `scale(${leaving ? 1 - 0.06 * fade : 1 - 0.46 * remaining})`
    filigree.style.transform = `rotate(${-20 * remaining}deg)`
  }
  if (mount.dataset.phase !== phase) mount.dataset.phase = phase
  light.draw(sequence.index, frame, sequence.reduced)
}
function restart(quiet = sequence.reduced) {
  sequence = new Sequence(quiet)
  mount.style.opacity = legend.style.opacity = '0'
  crystal.disabled = true
  transport()
}
function choose(i: number, animate = false) {
  sequence.select(i, animate)
  if (sequence.manual) details?.request(sequence.index)
  transport()
  if (sequence.shown >= 0) reveal()
  present()
}
$('effects').onclick = () => restart(false)
$('earlier').onclick = () => choose(sequence.index - 1)
$('later').onclick = () => choose(sequence.index + 1)
crystal.onclick = () => (portrait.hidden ? reveal() : showPhoto(sequence.shown))
$('playback').onclick = () => {
  if (sequence.done) restart()
  else sequence.paused = !sequence.paused
  transport()
}
function runShow(dt: number) {
  if (
    !viewing &&
    (sequence.shown < 0 || !portrait.hidden) &&
    !document.hidden &&
    drag === undefined &&
    v.scatter < 0.01 &&
    v.heart < 0.01 &&
    !sequence.done
  ) {
    const previous = sequence.shown
    const paused = sequence.paused
    // Only accelerate the first launch. Preserve the full two-second viewing time.
    const firstLaunch = mobile && sequence.index === 0 && sequence.shown < 0 && !sequence.manual
    sequence.advance(firstLaunch ? dt * 2.7 : dt)
    if (sequence.paused !== paused) transport()
    if (previous !== sequence.shown) reveal()
    if (sequence.done) {
      transport()
      if (seen.size === 9) beginFinale()
    }
  }
  if (mode === 'tree') present()
}
function layout() {
  const anchor = $('anchor').getBoundingClientRect()
  v.x = anchor.left
  const orbiting = mode === 'letter'
  v.size = anchor.height * (orbiting ? 0.52 : 1)
  // The heart cloud has its visual center 0.52 tree heights above the origin.
  v.y = orbiting ? anchor.top + anchor.height / 2 + v.size * 0.52 : anchor.bottom
  if (mode === 'tree') light.resize()
  if (mode === 'rain' || orbiting) ending.resize(anchor, mode === 'rain')
  boxes.style.left = v.x + 'px'
  boxes.style.top = v.y + v.size * 0.106 + 'px'
}
let quality = 1
function resize() {
  sky.resize()
  tree.resize(quality)
  layout()
}
window.addEventListener('resize', resize)
resize()
function change(next: Mode) {
  mode = next
  document.body.dataset.mode = next
  $('cover').hidden = next !== 'cover'
  $('intro').hidden = next !== 'intro'
  $('collection').hidden = !['tree', 'wall'].includes(next)
  $('show').hidden = $('ornaments').hidden = next !== 'tree'
  $('wall').hidden = next !== 'wall'
  $('final').hidden = next !== 'letter'
  $('finale').hidden = next !== 'letter' && next !== 'rain'
  $('skip-rain').hidden = next !== 'rain'
  boxes.disabled = next !== 'cover'
  boxes.hidden = next === 'intro' || next === 'rain'
  $('view').querySelector('span')!.textContent = next === 'tree' ? '全部照片' : '回到树下'
  $('view').setAttribute('aria-label', next === 'tree' ? '全部照片' : '回到树下')
  $('view')
    .querySelector('use')!
    .setAttribute('href', next === 'tree' ? '#grid' : '#back')
  layout()
}
function loadGift(data: Gift) {
  gift = data
  $('salute').textContent = data.to
  $('tagline').textContent = data.intro
  document.querySelector('.date time')!.textContent = data.date
  data.memories.forEach(({ src, when }, i) => {
    for (const kind of ['ball', 'tile']) {
      const b = document.createElement('button'),
        img = new Image()
      b.className = kind
      b.setAttribute('aria-label', `第${i + 1}张 · ${when}`)
      img.alt = ''
      img.src = src
      img.draggable = false
      b.append(img)
      if (kind === 'tile') {
        const n = document.createElement('b')
        n.textContent = '0' + (i + 1)
        b.append(n)
      }
      b.onclick = () => {
        if (performance.now() > blockUntil) kind === 'ball' ? choose(i, true) : showPhoto(i)
      }
      ;(kind === 'ball' ? balls : tiles).push(b)
      $(kind === 'ball' ? 'ornaments' : 'wall').append(b)
    }
  })
  ending.load(balls)
  update()
  ready = true
  startMusic()
}
async function init() {
  if (!file) {
    loadGift(demo())
    // The shortcut only exists for sample photos; it never marks real memories read.
    if (new URLSearchParams(location.search).get('preview') === 'finale') {
      seen = new Set(balls.map((_, i) => i))
      update()
      restart(false)
      change('tree')
      choose(8)
      sequence.paused = false
      transport()
    }
    return
  }
  let failure = '链接不完整，请复制包含 # 和后面内容的整条链接打开。'
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 18000)
  try {
    start.disabled = boxes.disabled = true
    start.querySelector('span')!.textContent = '星光加载中…'
    const key = location.hash.slice(1)
    if (!/^[\da-f]{64}$/i.test(key)) throw Error()
    failure = '当前浏览器不支持解密，请用手机系统浏览器打开完整链接。'
    if (!window.crypto?.subtle) throw Error()
    const secret = Uint8Array.from(key.match(/../g)!, (v) => parseInt(v, 16))
    failure = '首屏数据下载失败，请换个网络后重试。'
    const response = await fetch('./' + file, { signal: controller.signal })
    if (!response.ok) throw Error()
    const bytes = new Uint8Array(await response.arrayBuffer())
    failure = '无法解密这份礼物，请使用最新的完整分享链接。'
    const data: Gift = await unlock(bytes, secret)
    failure = '页面初始化失败，请在手机系统浏览器中打开。'
    if (data.details) {
      details = detailLoader(file, secret, detailChanged)
      details.request(0)
    }
    loadGift(data)
    start.disabled = boxes.disabled = false
    start.querySelector('span')!.textContent = '拆开礼物'
  } catch {
    boxes.hidden = true
    start.disabled = false
    start.querySelector('span')!.textContent = '重新加载'
    start.onclick = () => location.reload()
    $('warning').textContent = failure
  } finally {
    clearTimeout(timer)
  }
}
function update() {
  for (const [i, b] of balls.entries()) {
    b.classList.toggle('seen', seen.has(i))
    tiles[i].classList.toggle('seen', seen.has(i))
  }
  $('count').textContent =
    seen.size === 9 ? '9 / 9  ·  新年贺卡已送达' : `已看  ${seen.size} / 9  ·  看完有张新年贺卡`
  $('read').hidden = $('letter').hidden = seen.size !== 9
}
let intro: gsap.core.Timeline
function finishIntro() {
  intro?.kill()
  gsap.set('.lid', { clearProps: 'all' })
  restart()
  change('tree')
  v.scatter = 0
  v.light = 1
  v.angle = 0
  velocity = 0
  gsap.set(boxes, { clearProps: 'opacity' })
  gsap.fromTo(
    '#collection,.ball',
    { opacity: 0 },
    { opacity: 1, stagger: 0.03, duration: reduced ? 0 : 0.45 }
  )
}
function openGift() {
  if (!ready || mode !== 'cover') return
  details?.warm()
  startMusic(true)
  if (reduced) {
    finishIntro()
    return
  }
  if (mobile) {
    mode = 'intro'
    intro = gsap
      .timeline({ onComplete: finishIntro })
      .to('#cover', { opacity: 0, duration: 0.32 }, 0)
      .to('.lid', { y: -52, rotation: -14, duration: 0.36 }, 0)
      .to(boxes, { opacity: 0, duration: 0.3 }, 0.18)
      .to(v, { light: 1.6, yoyo: true, repeat: 1, duration: 0.24 }, 0)
    return
  }
  const code = document.querySelector('pre')!
  code.textContent = ''
  const lines = `// 平安夜，开始下雪了\nconst tree = new Pine()\nawait snow.fall()\ntree.lightUp(9)\n// 圣诞快乐！\n// 也提前祝你新年快乐！`
  const typed = { n: 0 }
  mode = 'intro'
  intro = gsap
    .timeline({ onComplete: finishIntro })
    .to('#cover', { opacity: 0, duration: 0.4 }, 0)
    .to('.lid', { y: -57, rotation: -14, duration: 0.42 }, 0)
    .to(boxes, { opacity: 0, duration: 0.45 }, 0.25)
    .to(v, { scatter: 1, duration: 1.2, ease: 'power2.inOut' }, 0)
    .call(
      () => {
        change('intro')
        gsap.set('.lid', { clearProps: 'all' })
      },
      [],
      0.72
    )
    .to(
      typed,
      {
        n: lines.length,
        duration: 4.65,
        ease: 'none',
        onUpdate: () => {
          code.textContent = lines.slice(0, Math.round(typed.n))
        },
      },
      0.73
    )
    .to(v, { scatter: 0, duration: 3.9, ease: 'power2.inOut' }, 1.76)
    .to(v, { light: 1.7, yoyo: true, repeat: 1, duration: 0.35 }, 5.26)
}
start.onclick = boxes.onclick = openGift
$('skip').onclick = finishIntro
function toggleWall() {
  const wall = mode === 'tree'
  change(wall ? 'wall' : 'tree')
  gsap.to(v, {
    scatter: wall ? 1 : 0,
    light: wall ? 0.52 : 1,
    heart: 0,
    duration: reduced ? 0 : 0.92,
    overwrite: true,
  })
  gsap.fromTo(
    wall ? '.tile' : '.ball',
    { opacity: 0 },
    { opacity: 1, duration: reduced ? 0 : 0.38, stagger: reduced ? 0 : 0.035 }
  )
}
$('view').onclick = toggleWall
function showPhoto(i: number) {
  if (!['tree', 'wall'].includes(mode)) return
  current = (i + 9) % 9
  const memory = gift.memories[current]
  details?.request(current)
  renderDetail(current, photo, $('photo-status'))
  $('number').textContent = '0' + (current + 1) + ' / 09'
  $('when').textContent = memory.when
  $('words').textContent = memory.words
  if (!album.open) album.showModal()
  viewing = true
  gsap.fromTo(
    photo,
    { opacity: 0.5, scale: 0.96 },
    { opacity: 1, scale: 1, duration: reduced ? 0 : 0.3, overwrite: true }
  )
}
$('photo-status').onclick = () => showPhoto(current)
album.onclose = () => {
  viewing = false
}
$('exit').onclick = () => album.close()
$('prev').onclick = () => showPhoto(current - 1)
$('next').onclick = () => showPhoto(current + 1)
album.onclick = (e) => {
  if (
    e.target === album &&
    ((e as PointerEvent).clientY < album.getBoundingClientRect().top ||
      (e as PointerEvent).clientY > album.getBoundingClientRect().bottom)
  )
    album.close()
}
album.onkeydown = (e) => {
  if (e.key === 'ArrowLeft') showPhoto(current - 1)
  if (e.key === 'ArrowRight') showPhoto(current + 1)
}
let swipe = 0
photo.onpointerdown = (e) => {
  photo.setPointerCapture(e.pointerId)
  swipe = e.clientX
}
photo.onpointerup = (e) => {
  const d = e.clientX - swipe
  if (Math.abs(d) > 36) showPhoto(current + (d > 0 ? -1 : 1))
}
let typing: gsap.core.Tween | undefined,
  lastMode: Mode = 'tree'
function beginFinale() {
  if (seen.size !== 9 || (mode !== 'tree' && mode !== 'wall')) return
  if (album.open) album.close()
  lastMode = mode
  // Returning from a manually opened card should not immediately open it again.
  if (!sequence.done) {
    sequence.paused = true
    transport()
  }
  if (sequence.reduced) return letter()
  endingTime = 0
  change('rain')
  ending.rain(0)
  gsap.to(v, { scatter: 1, light: 0.25, duration: 1.8, ease: 'power2.inOut', overwrite: true })
}
function letter() {
  endingTime = 0
  change('letter')
  ending.orbit(0, sequence.reduced)
  gsap.to(v, {
    heart: 1,
    scatter: 0,
    light: 1.15,
    duration: sequence.reduced ? 0 : 1.8,
    overwrite: true,
  })
  const msg = Array.from(gift.letter + '\n\n—— ' + gift.from),
    written = { n: 0 }
  $('note').textContent = ''
  gsap.fromTo(
    '.paper h2',
    { opacity: 0, y: 14 },
    { opacity: 1, y: 0, duration: sequence.reduced ? 0 : 1.2, overwrite: true }
  )
  $('note').scrollTop = 0
  document.querySelector('.paper')!.scrollTop = 0
  typing = gsap.to(written, {
    n: msg.length,
    delay: sequence.reduced ? 0 : 1.55,
    duration: sequence.reduced ? 0 : Math.min(11, msg.length * 0.114),
    ease: 'none',
    onUpdate: () => {
      $('note').textContent = msg.slice(0, Math.floor(written.n)).join('')
    },
    onComplete: () => {
      $('note').textContent = msg.join('')
    },
  })
}
$('read').onclick = $('letter').onclick = beginFinale
$('skip-rain').onclick = letter
$('note').onclick = () => typing?.progress(1)
$('return').onclick = () => {
  typing?.kill()
  change(lastMode)
  gsap.to(v, {
    heart: 0,
    scatter: lastMode === 'wall' ? 1 : 0,
    light: lastMode === 'wall' ? 0.52 : 1,
    duration: reduced ? 0 : 0.95,
    overwrite: true,
  })
}
$('again').onclick = () => {
  typing?.kill()
  gsap.killTweensOf(v)
  change('cover')
  v.heart = v.scatter = v.angle = 0
  v.light = 1
  gsap.set('#cover', { opacity: 1 })
}
let last = 0,
  drag: number | undefined,
  previousX = 0,
  travel = 0,
  blockUntil = 0,
  velocity = 0
const stage = $('stage')
stage.onpointerdown = (e) => {
  if (mode !== 'tree' || drag !== undefined) return
  drag = e.pointerId
  travel = 0
  previousX = e.clientX
  velocity = 0
  ;(e.target as Element).setPointerCapture(drag)
}
stage.onpointermove = (e) => {
  if (drag !== e.pointerId) return
  const dx = e.clientX - previousX
  previousX = e.clientX
  travel += Math.abs(dx)
  velocity = dx * 0.01
  v.angle -= velocity
}
stage.onpointercancel = stage.onpointerup = (e) => {
  if (drag !== e.pointerId) return
  drag = undefined
  if (travel > 7) blockUntil = performance.now() + 180
}
let clock = 0,
  samples = 0,
  slow = 0
function animate(now: number) {
  requestAnimationFrame(animate)
  const elapsed = now - last
  if (elapsed < 1000 / (viewing ? 8 : reduced ? 20 : mobile ? 30 : 50) - 1) return
  const dt = Math.min(0.07, elapsed / 1000)
  last = now
  if (!reduced) clock += dt
  if (!viewing && drag === undefined) {
    if (!reduced && (mode === 'cover' || mode === 'intro')) v.angle += dt * 0.069
    v.angle -= velocity * dt * 18
    velocity *= 0.86
  }
  if (!viewing && !reduced && samples < 65) {
    samples++
    if (elapsed > 48) slow++
    if (samples === 64 && slow > 24) {
      quality = 0.75
      tree.resize(quality)
    }
  }
  if (mode === 'tree') runShow(elapsed / 1000)
  else if (mode === 'rain' || mode === 'letter') {
    if (!document.hidden) endingTime += Math.min(0.2, elapsed / 1000)
    if (mode === 'letter') ending.orbit(endingTime, sequence.reduced)
    else if (endingTime >= rainSeconds) letter()
    else ending.rain(endingTime)
  }
  sky.draw(clock)
  tree.draw(clock)
}
change('cover')
const arrival = $('arrival')
if (file && new URLSearchParams(location.search).get('speed') === '1') {
  void measureLoad(file)
} else {
  arrival.remove()
  // Opening the complete link over an already open bare URL only changes the fragment.
  if (file) window.addEventListener('hashchange', () => location.reload())
  void init()
  requestAnimationFrame(animate)
}

// A link without the private fragment can measure the same two startup transfers.
// Do not decrypt, load large photos, print URLs or send measurements anywhere.
async function measureLoad(name: string) {
  const startup = performance.now()
  const seconds = (ms: number) => (Math.max(0, ms) / 1000).toFixed(2) + ' 秒'
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const lines = ['圣诞礼物 · 加载测速']
  if (nav) {
    lines.push(
      '打开到收到首字节  ' + seconds(nav.responseStart),
      '首页下载  ' + seconds(nav.responseEnd - nav.responseStart),
      '下载结束到页面初始化  ' + seconds(startup - nav.responseEnd)
    )
  }
  arrival.textContent = lines.join('\n') + '\n正在测量首屏包…'
  try {
    const url = new URL(name, location.href).href
    const response = await fetch(url)
    if (!response.ok) throw Error()
    await response.arrayBuffer()
    const entry = performance.getEntriesByName(url)[0]
    if (entry) lines.push('首屏包请求（与首页并行）  ' + seconds(entry.duration))
    lines.push('启动和首屏数据就绪  ' + seconds(performance.now()))
  } catch {
    lines.push('首屏包下载失败')
  }
  arrival.textContent = lines.join('\n')
}
