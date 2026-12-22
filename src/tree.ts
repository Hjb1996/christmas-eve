import {
  WebGLRenderer,
  ShaderMaterial,
  BufferGeometry,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Points,
  Scene,
  OrthographicCamera,
  Vector2,
  AdditiveBlending,
} from 'three'
import { cloud } from './points'
export const colors = ['#ff688e', '#ffd2ce', '#cf73a4', '#ffe3ae', '#ff8755']
const vertexShader = `
attribute vec4 style;
attribute float phase;
attribute vec4 target;
uniform vec2 origin, viewport;
uniform float time, angle, size, scatter, heart, pixel, light;
varying vec3 color;
varying float alpha, kind;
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
varying vec3 color;
varying float alpha,kind;
void main(){
  vec2 pt=abs(gl_PointCoord*2.-1.);
  float d=length(pt);
  float power=1.-smoothstep(.05,1.,d);
  if(kind>.5&&kind<1.5){
    float rays=max(0.,1.-min(pt.x,pt.y)*23.)*max(0.,1.-d);
    power=pow(power,4.)*.75+rays+max(.0,1.-d*7.);
  }else if(kind>1.5&&kind<2.5)power=pow(power,2.4);
  gl_FragColor=vec4(color,alpha*power);
}`
export function makeTree(canvas: HTMLCanvasElement) {
  const pts = cloud()
  let w = 0,
    h = 0,
    d = 1
  const state = { angle: 0, scatter: 0, heart: 0, light: 1, x: 0, y: 0, size: 0 }
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  })
  let resize: () => void, draw: (t: number) => void
  if (context) {
    const web = new WebGLRenderer({ canvas, context, alpha: true })
    const scene = new Scene(),
      camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2)
    const geo = new BufferGeometry(),
      buf = new InterleavedBuffer(pts, 12)
    for (const [name, n, offset] of [
      ['position', 3, 0],
      ['style', 4, 3],
      ['phase', 1, 7],
      ['target', 4, 8],
    ] as const)
      geo.setAttribute(name, new InterleavedBufferAttribute(buf, n, offset))
    const uniforms = {
      origin: { value: new Vector2() },
      viewport: { value: new Vector2() },
      pixel: { value: 1 },
      time: { value: 0 },
      angle: { value: 0 },
      scatter: { value: 0 },
      heart: { value: 0 },
      size: { value: 0 },
      light: { value: 1 },
    }
    const mat = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      blending: AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    })
    const points = new Points(geo, mat)
    points.frustumCulled = false
    scene.add(points)
    resize = () => {
      web.setPixelRatio(d)
      web.setSize(w, h, false)
      uniforms.viewport.value.set(w, h)
      uniforms.pixel.value = d
    }
    draw = (t) => {
      uniforms.time.value = t
      uniforms.origin.value.set(state.x, state.y)
      for (const prop of ['angle', 'scatter', 'heart', 'light', 'size'] as const)
        uniforms[prop].value = state[prop]
      web.render(scene, camera)
    }
  } else {
    // Canvas fallback for embedded browsers without WebGL2.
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
      for (let i = 0; i < pts.length; i += 36) {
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
          ctx.fillRect(u - rad, v, rad * 2, 0.8)
          ctx.fillRect(u, v - rad, 0.8, rad * 2)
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
