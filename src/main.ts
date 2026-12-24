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
function reveal() {
  const i = sequence.shown
  const memory = gift.memories[i]
  const image = $<HTMLImageElement>('portrait')
  image.src = details?.get(i) ?? memory.src
  details?.request(i)
  if (!sequence.paused && !sequence.manual) details?.request(i + 1, true)
  image.alt = memory.when
  $('step').textContent = '0' + (i + 1) + ' / 09'
  $('line').textContent = memory.words || memory.when
  mark(i)
}

// Keep the frame, caption, and particle effects on the same clock.
function present() {
  const frame = sequence.frame
  const { phase, open, fade } = frame
  const leaving = phase === 'guide' && sequence.shown >= 0
  const alpha = leaving ? 1 - fade : Math.min(1, open * 1.8)
  mount.style.opacity = legend.style.opacity = String(alpha)
  crystal.disabled = phase !== 'hold' || sequence.shown < 0
  if (alpha > 0) {
    const remaining = leaving ? 0 : (1 - open) ** 3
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
crystal.onclick = () => showPhoto(sequence.shown)
$('playback').onclick = () => {
  if (sequence.done) restart()
  else sequence.paused = !sequence.paused
  transport()
}
function runShow(dt: number) {
  if (
    !viewing &&
    !document.hidden &&
    drag === undefined &&
    v.scatter < 0.01 &&
    v.heart < 0.01 &&
    !sequence.done
  ) {
    const previous = sequence.shown
    const paused = sequence.paused
    sequence.advance(dt)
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
  try {
    start.disabled = boxes.disabled = true
    start.querySelector('span')!.textContent = '星光加载中…'
    const key = location.hash.slice(1)
    if (!/^[\da-f]{64}$/i.test(key)) throw Error()
    const secret = Uint8Array.from(key.match(/../g)!, (v) => parseInt(v, 16))
    const response = await fetch('./' + file)
    if (!response.ok) throw Error()
    const data: Gift = await unlock(new Uint8Array(await response.arrayBuffer()), secret)
    if (data.details) {
      details = detailLoader(file, secret, (i, url) => {
        if (sequence.shown === i) $<HTMLImageElement>('portrait').src = url
        if (viewing && current === i) photo.src = url
      })
    }
    loadGift(data)
    start.disabled = boxes.disabled = false
    start.querySelector('span')!.textContent = '拆开礼物'
  } catch {
    start.hidden = boxes.hidden = true
    $('warning').textContent = '礼物暂时没能打开。请在联网时用原始完整链接重试，保留 # 后面的内容。'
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
  details?.request(0)
  startMusic(true)
  if (reduced) {
    finishIntro()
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
  photo.src = details?.get(current) ?? memory.src
  details?.request(current)
  photo.alt = memory.when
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
  mark(current)
}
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
  if (elapsed < 1000 / (viewing ? 8 : reduced ? 20 : 50) - 1) return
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
void init()
requestAnimationFrame(animate)
