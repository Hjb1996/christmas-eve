// Only a file explicitly chosen on this device can become the soundtrack.
export function player(button: HTMLButtonElement) {
  const picker = document.querySelector<HTMLInputElement>('#track')!
  const replace = document.querySelector<HTMLButtonElement>('#replace')!
  const label = document.getElementById('sound-label')!
  const audio = new Audio()
  audio.loop = true
  audio.volume = 0.55
  function render() {
    button.setAttribute('aria-pressed', String(!audio.paused))
    label.textContent = audio.error ? '请重新选歌' : audio.paused ? '播放' : '暂停音乐'
  }
  audio.onplaying = audio.onpause = audio.onerror = render
  const play = () => audio.play().catch(render)
  replace.onclick = () => picker.click()
  picker.onchange = () => {
    const file = picker.files?.[0]
    if (!file) return
    picker.value = ''
    if (audio.src) URL.revokeObjectURL(audio.src)
    audio.src = URL.createObjectURL(file)
    button.title = file.name + ' · 仅在本机播放'
    replace.hidden = false
    void play()
  }
  button.onclick = () => {
    if (!audio.src || audio.error) picker.click()
    else if (audio.paused) void play()
    else audio.pause()
  }
}
