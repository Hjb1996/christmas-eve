// Each parcel has a pleated metallic ribbon, a folding lid and a two-loop bow.
export function gifts() {
  const gradients = [
    '#fff1d3 #ddaa68 #ffecc1 #a95b32',
    '#fff2f1 #faabb2 #a73659',
    '#e37b89 #ab2146 #5e1238',
    '#fff7ea #f7cec3 #c67578',
    '#f8c6bd #c66279 #78203f',
  ]
  function box(x: number, y: number, s: number, r: number, c: number) {
    return `<g transform="translate(${x} ${y}) scale(${s}) rotate(${r})" stroke="#ffddbb" stroke-width=".5">
      <path d="M-43 -54L12 -46 12 5 -43 -3Z" fill="url(#g${c})"/>
      <path d="M12 -46L42 -54 42 -3 12 5Z" fill="url(#g${c})"/>
      <path d="M12 -46L42 -54 42 -3 12 5Z" fill="#521131" opacity=".31"/>
      <path d="M-23 -52l11 2V1l-11 -1ZM23 -49l7 -2V0l-7 2Z" fill="url(#g0)"/>
      <g class="lid">
        <path fill="url(#g${c})" d="M-46 -63L-11 -72 45 -63V-51L12 -42 -46 -51Z"/>
        <path d="M-46 -63L12 -54 45 -63 45 -51 12 -42 12 -54" stroke="#ffe3cf" fill="#732043" fill-opacity=".28"/>
        <path d="M-24 -48v-12L10 -69l11 2-34 9v12ZM23 -45v-12l-56 -9 9 -3 56 10v12Z" fill="url(#g0)"/>
        <g transform="translate(-2 -66)" fill="none" stroke="url(#g0)" stroke-width="5">
          <path d="M0 1C-48 -8 -23 -40 0 1C43 -46 38 -2 0 1C-7 12 -25 5 -30 23M0 0Q17 -3 28 15"/>
          <path d="M-1 0Q-13 -28 -24 -17M1 0Q19 -26 26 -18" stroke="#fff4c2" stroke-width="1.4"/>
          <rect x="-6" y="-5" width="12" height="10" rx="4" fill="#ffdda2" stroke-width="2"/>
        </g>
      </g>
    </g>`
  }
  return `<svg viewBox="0 0 360 165"><defs>${gradients
    .map(
      (stops, i) =>
        `<linearGradient id="g${i}" x2="100%" y2="25%">${stops
          .split(' ')
          .map((v, j, a) => `<stop offset="${j / (a.length - 1)}" stop-color="${v}"/>`)
          .join('')}</linearGradient>`
    )
    .join('')}</defs>
  ${box(111, 127, 0.83, -7, 3)}${box(246, 130, 0.96, 6, 2)}${box(175, 144, 1.32, 0, 1)}${box(74, 142, 0.57, -5, 2)}${box(286, 144, 0.56, 7, 3)}${box(228, 152, 0.56, -6, 4)}</svg>`
}
