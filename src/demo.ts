import greetings from '../messages.example.json'
import { random } from './night'
export type Gift = {
  to: string
  from: string
  date: string
  intro: string
  letter: string
  memories: { when: string; words: string; src: string }[]
}
const scenes = [
  ['#612b57', '#faa599', '#ffe1c4', '第一场雪'],
  ['#19274c', '#689fba', '#e5fcff', '冬日列车'],
  ['#40244e', '#9276ae', '#f9ceac', '星空下'],
  ['#b34a53', '#ffbe7b', '#ffffd3', '日落之前'],
  ['#184c58', '#5bbcaf', '#dffff7', '北方的光'],
  ['#281f54', '#b275a8', '#ffe4e7', '月亮来信'],
  ['#943c60', '#ff9b9e', '#ffebd9', '去看海'],
  ['#22355a', '#417493', '#d4ecff', '灯火可亲'],
  ['#7c273f', '#e8766e', '#ffdfad', '圣诞快乐'],
]
function postcard(i: number) {
  const r = random(20 + i),
    [ink, sky, cream] = scenes[i]
  const repeat = (n: number, f: (j: number) => string) =>
    Array.from({ length: n }, (_, j) => f(j)).join('')
  const pine = (x: number, y: number, height: number, color: string) =>
    `<path transform="translate(${x} ${y}) scale(${height / 100})" fill="${color}" d="M0 -100 -17 -61 -10 -64 -26 -36 -16 -38 -35 -4 -4 -8 -3 5 4 5 4 -8 35 -4 16 -38 26 -36 10 -64 17 -61Z"/>`
  const hut = (x: number, y: number) => `<g transform="translate(${x} ${y})">
    <path fill="${ink}" d="M-55 0v-52l55-54 55 54V0Z"/>
    <path d="M-68 -45 0 -110 68 -45" stroke="${cream}" stroke-width="9" fill="none"/>
    <path fill="#ffe292" d="M-33 -43h24v23h-24zM10 -43h24v23H10zM-5 -67h10v10H-5Z"/></g>`
  const pic = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="800" viewBox="0 0 640 800">
    <defs><linearGradient id="d" x2="0" y2="1"><stop stop-color="${ink}"/><stop offset=".59" stop-color="${sky}"/><stop offset="1" stop-color="${cream}"/></linearGradient></defs>
    <path fill="url(#d)" d="M0 0h640v800H0z"/>
    <circle cx="${i % 2 ? 227 : 387}" cy="${(i % 3) * 50 + 200}" r="${i % 2 ? 95 : 58}" fill="${cream}"/>
    ${i === 4 ? '<path d="M-10 80Q240 325 360 111T650 181V60Q498 -50 360 33T0 0Z" fill="#ceffc2" opacity=".38"/>' : ''}
    ${repeat(90, () => `<circle fill="white" opacity="${r()}" cx="${r() * 640}" cy="${r() * 720}" r="${r() * 2 + 1}"/>`)}
    ${repeat(3, (j) => `<path fill="${ink}" opacity="${0.31 + j * 0.21}" d="M0 660 ${repeat(8, (k) => `L${k * 99} ${r() * 180 + 260 + j * 75} `)}V800H0Z"/>`)}
    <path d="M0 505Q230 568 640 467V800H0Z" fill="${cream}"/>
    ${repeat(26, () => pine(r() * 640, 510 + r() * 62, 32 + r() * 135, ink))}
    <path fill="${sky}" d="M0 542Q281 620 640 511V800H0Z"/>
    ${[0, 4, 7, 8].includes(i) ? hut(354, 574) : ''}
    ${i === 7 ? hut(210, 592) + hut(484, 552) : ''}
    ${i === 1 ? `<path fill="${ink}" d="M0 610H640v13H0zM93 553h420q30 0 60 50H93Z"/>${repeat(13, (k) => `<path fill="#ffdf9c" d="M${118 + 32 * k} 565h19v17h-19Z"/>`)}` : ''}
    ${[2, 3, 5, 6].includes(i) ? repeat(48, () => `<rect fill="${cream}" y="${560 + r() * 220}" x="${140 + r() * 290}" height="3" width="${r() * 78}"/>`) : ''}
    ${
      i === 8
        ? pine(201, 627, 356, '#492438') +
          repeat(40, () => {
            const y = r()
            return `<circle fill="#ffdc9c" cx="${201 + (r() - 0.5) * y * 185}" cy="${290 + y * 300}" r="5"/>`
          })
        : ''
    }
    <path fill="${ink}" d="M0 628Q180 680 327 745Q522 686 640 643V800H0Z"/>
    ${repeat(8, (k) => pine(k % 2 ? r() * 90 : 640 - r() * 80, 690 + r() * 91, 160 + r() * 280, ink))}
    ${repeat(92, () => `<circle fill="white" opacity="${r() * 0.8}" cx="${r() * 640}" cy="${r() * 800}" r="${r() * 3}"/>`)}
  </svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pic)
}
export function demo(): Gift {
  return {
    ...greetings,
    memories: scenes.map(([, , , when], i) => ({
      when,
      words: greetings.memories[i].words,
      src: postcard(i),
    })),
  }
}
