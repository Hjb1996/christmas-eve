import { cloud } from './points'
export const colors = ['#ff688e', '#ffd2ce', '#cf73a4', '#ffe3ae', '#ff8755']
const vertexShader = `
precision highp float;
attribute vec3 position;
attribute vec4 style;
attribute float phase;
attribute vec4 target;
uniform vec2 origin, viewport;
uniform float time, angle, size, scatter, heart, pixel, light;
varying mediump vec3 color;
varying mediump float alpha, kind;
void main(){
  vec3 p=position;
  kind=style.w;
  if(kind<2.5){
    mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    p.xz=rot*p.xz;
    if(p.y>1.02) p.xy=position.xy+vec2(0.,sin(time*2.)*.003);
    p.y+=p.z*.094;
  }
  float m=smoothstep(phase*.32,phase*.32+.68,scatter);
  vec2 xy=mix(p.xy,target.xy+.024*vec2(cos(time+phase*22.),sin(time+phase*15.)),m);
  xy=mix(xy,(target.zw-.5)*(1.+.016*sin(time*3.5))+.5,heart);
  vec2 clip=(origin+vec2(xy.x,-xy.y)*size)/viewport;
  gl_Position=vec4(clip.x*2.-1.,1.-clip.y*2.,0.,1.);
  color=style.y<.5?vec3(1.,.34,.59):style.y<1.5?vec3(1.,.8,.74):style.y<2.5?vec3(.8,.33,.58):style.y<3.5?vec3(1.,.86,.6):vec3(1.,.48,.27);
  float pulse=.72+.28*sin(time*(1.1+phase*3.)+phase*124.);
  float depth=kind>2.5||p.y>1.?1.:smoothstep(-.32,.29,p.z);
  float star=step(.5,kind)*(1.-step(1.5,kind));
  float gain=mix(.92,pulse,star);
  alpha=style.z*(.32+.82*depth)*gain*(.85+.3*pulse)*(1.-m*.69)*(1.-heart*.47)*light;
  float s=style.x*pixel*clamp(size/510.,.70,1.55)*mix(.72,1.1,depth);
  gl_PointSize=max(1.,s*mix(1.,pulse*1.15,star)*(1.-heart*.32));
}`
const fragmentShader = `
precision mediump float;
varying mediump vec3 color;
varying mediump float alpha,kind;
void main(){
  vec2 pt=abs(gl_PointCoord*2.-1.);
  float d=length(pt);
  float power=1.-smoothstep(.05,1.,d);
  if(kind>1.5&&kind<2.5)power=pow(power,2.4);
  gl_FragColor=vec4(color,alpha*power);
}`

type GL = WebGLRenderingContext | WebGL2RenderingContext

// The tree is a single point cloud. Upload its interleaved data once.
function pointProgram(gl: GL, pts: Float32Array) {
  const program = gl.createProgram()!
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader],
  ] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw Error(message || 'Cannot link particle shader')
  }
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW)
  for (const [name, n, offset] of [
    ['position', 3, 0],
    ['style', 4, 3],
    ['phase', 1, 7],
    ['target', 4, 8],
  ] as const) {
    const index = gl.getAttribLocation(program, name)
    gl.vertexAttribPointer(index, n, gl.FLOAT, false, 48, offset * 4)
    gl.enableVertexAttribArray(index)
  }
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  return {
    origin: uniform('origin'),
    viewport: uniform('viewport'),
    pixel: uniform('pixel'),
    time: uniform('time'),
    angle: uniform('angle'),
    scatter: uniform('scatter'),
    heart: uniform('heart'),
    size: uniform('size'),
    light: uniform('light'),
  }
}

function graphics(canvas: HTMLCanvasElement, pts: Float32Array) {
  try {
    const opts: WebGLContextAttributes = {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
    }
    const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts)
    if (gl) return { gl, uniforms: pointProgram(gl, pts) }
  } catch {
    // Embedded browsers can expose WebGL but reject the context or shader.
  }
}
export function makeTree(canvas: HTMLCanvasElement) {
  const pts = cloud()
  let w = 0,
    h = 0,
    d = 1
  const state = { angle: 0, scatter: 0, heart: 0, light: 1, x: 0, y: 0, size: 0 }
  const gpu = graphics(canvas, pts)
  let resize: () => void, draw: (t: number) => void
  if (gpu) {
    const { gl } = gpu
    let u = gpu.uniforms
    resize = () => {
      canvas.width = w * d
      canvas.height = h * d
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(u.viewport, w, h)
      gl.uniform1f(u.pixel, d)
    }
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
    canvas.addEventListener('webglcontextrestored', () => {
      u = pointProgram(gl, pts)
      resize()
    })
    draw = (t) => {
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(u.time, t)
      gl.uniform2f(u.origin, state.x, state.y)
      for (const prop of ['angle', 'scatter', 'heart', 'light', 'size'] as const)
        gl.uniform1f(u[prop], state[prop])
      gl.drawArrays(gl.POINTS, 0, pts.length / 12)
    }
  } else {
    // A canvas that already acquired a WebGL context cannot switch to Canvas2D.
    if (!canvas.getContext('2d')) {
      const replacement = canvas.cloneNode() as HTMLCanvasElement
      canvas.replaceWith(replacement)
      canvas = replacement
    }
    const ctx = canvas.getContext('2d')!
    resize = () => {
      canvas.width = w * d
      canvas.height = h * d
      ctx.scale(d, d)
      ctx.globalCompositeOperation = 'lighter'
    }
    draw = (t) => {
      ctx.clearRect(0, 0, w, h)
      const { x, y, size, scatter: m, heart: f, angle: a } = state,
        sin = Math.sin(a),
        cos = Math.cos(a)
      const stride = w < 760 ? 60 : 36
      for (let i = 0; i < pts.length; i += stride) {
        const px = pts[i],
          py = pts[i + 1],
          z = pts[i + 2],
          s = pts[i + 3],
          col = pts[i + 4],
          o = pts[i + 5],
          k = pts[i + 6],
          ph = pts[i + 7]
        const sx = pts[i + 8],
          sy = pts[i + 9],
          hx = pts[i + 10],
          hy = pts[i + 11]
        const fixed = k === 3 || py > 1.02
        const tx = (fixed ? px : px * cos - z * sin) * (1 - m) + sx * m,
          ty = (py + (fixed ? 0 : (px * sin + z * cos) * 0.094)) * (1 - m) + sy * m
        const u = x + size * (tx * (1 - f) + hx * f),
          v = y - size * (ty * (1 - f) + hy * f),
          rad = Math.max(0.65, (s * size) / 990)
        ctx.fillStyle = colors[col]
        ctx.globalAlpha = Math.min(
          1,
          o * (0.72 + 0.27 * Math.cos(t * 2 + ph * 56)) * (1 - m * 0.7) * state.light
        )
        if (k === 1) {
          ctx.beginPath()
          ctx.arc(u, v, rad * 0.75, 0, Math.PI * 2)
          ctx.fill()
        } else if (k === 2) {
          ctx.globalAlpha *= 0.13
          ctx.beginPath()
          ctx.arc(u, v, rad, 0, 6.29)
          ctx.fill()
        } else ctx.fillRect(u, v, rad * 1.5, rad * 1.5)
      }
    }
  }
  return {
    state,
    draw,
    resize(quality = 1) {
      w = canvas.clientWidth
      h = canvas.clientHeight
      d = Math.min(devicePixelRatio, 2, Math.sqrt(3100000 / (w * h))) * quality
      resize()
    },
  }
}
