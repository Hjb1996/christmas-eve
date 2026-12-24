import { readFile, writeFile, stat, readdir } from 'node:fs/promises'
import { personalize } from './personalize.mjs'
const html = await readFile('dist/index.html', 'utf8')
const js = html.match(/<script[^>]+src="\.\/(assets\/[^"]+.js)"[^>]*><\/script>/)
const css = html.match(/<link[^>]+href="\.\/(assets\/[^"]+.css)"[^>]*>/)
if (!js || !css) throw Error('找不到构建资源，请检查 HTML 模板。')
const notices = await Promise.all(
  ['three', '@fontsource/great-vibes'].map(
    async (p) => p + '\n' + (await readFile('node_modules/' + p + '/LICENSE', 'utf8'))
  )
)
notices.push('GSAP 3.13.0 · Copyright GreenSock / Webflow. https://gsap.com/standard-license/')
const license = notices.join('\n\n')
await writeFile('dist/NOTICE.txt', license)
const code = await readFile('dist/' + js[1], 'utf8')
const style = await readFile('dist/' + css[1], 'utf8')
// Let the small welcome screen paint before the browser receives the font and 3D engine.
const offline = html
  .replace(js[0], '')
  .replace(css[0], '')
  .replace(/(<div id="arrival"[^>]*>.*?<\/div>)/, (arrival) => arrival + '<style>' + style + '</style>')
  .replace(
    '</body>',
    () =>
      '<script type="module">' +
      code.replace(/<\/script/gi, '<\\/script') +
      '</script>\n<!--\n' +
      license.replaceAll('--', '–') +
      '\n-->\n</body>'
  )
await writeFile('Preview.html', offline)
const hasPrivate = await stat('private').then(
  () => true,
  (e) => {
    if (e.code === 'ENOENT') return false
    throw e
  }
)
const hasPhotos = (
  await readdir('photos').catch((e) => {
    if (e.code !== 'ENOENT') throw e
    return []
  })
).some((n) => !n.startsWith('.'))
if (hasPrivate || hasPhotos) {
  // Fail closed if the inputs for a private build are incomplete.
  await writeFile(
    'dist/index.html',
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>未完成</title>照片打包尚未完成，请检查构建日志。</html>'
  )
  const id = await personalize('.', html)
  console.log('已打包 9 张加密照片。请在本地查看 private/link-' + id + '.txt，不要上传该文件。')
} else console.log('已生成示例网站和离线版 Preview.html。')
