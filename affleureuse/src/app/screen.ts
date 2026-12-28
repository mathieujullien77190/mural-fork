import * as THREE from 'three'
import { createModel } from './model.ts'
import { advice, drawn, edge, type Live, measures, START, status, type Tone } from './state.ts'

// L'écran de l'application : la machine en 3D, et les mesures par-dessus. Le même pour le vrai téléphone et pour celui de la vue 3D,
// où il est dessiné dans une texture : rien ici ne suppose une page.

/** `simple` : les deux distances en très grand, sans 3D. */
export type View = 'simple' | 'fraise' | 'machine'
export type Zone = View | 'reglages'
type Eye = { target: THREE.Vector3; size: number; yaw: number; pitch: number }
const eyes = (): Record<'fraise' | 'machine', Eye> => ({
  fraise: { target: new THREE.Vector3(0, 10, -16), size: 150, yaw: 0.72, pitch: 0.42 },
  machine: { target: new THREE.Vector3(0, -115, -70), size: 760, yaw: 0.6, pitch: 0.4 },
})
const TONES: Record<Tone, string> = { ok: '#3ecf73', move: '#ffb52e', bad: '#ff5a4f', off: '#8fa1b3' }
/** Part de l'écran prise par les mesures, à droite. */
const PANEL = 0.34

export const createScreen = (width: number, height: number) => {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x18222d)
  scene.add(new THREE.HemisphereLight(0xffffff, 0x54606c, 1.35))
  const sun = new THREE.DirectionalLight(0xfff2e0, 1.9)
  sun.position.set(300, 700, 500)
  scene.add(sun)
  const model = createModel()
  scene.add(model.group)
  const camera = new THREE.PerspectiveCamera(30, 1, 5, 6000)

  const paper = document.createElement('canvas')
  const pen = paper.getContext('2d')
  if (!pen) throw new Error('canevas 2D indisponible')
  let texture = new THREE.CanvasTexture(paper)
  const glass = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false })
  const over = new THREE.Scene()
  over.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glass))
  const flatEye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  let live: Live = START
  let view: View = 'fraise'
  let eye = eyes()
  let zones: { id: Zone; x: number; y: number; w: number; h: number }[] = []
  let dirty = true

  const aim = () => {
    if (view === 'simple') return
    const { target, size, yaw, pitch } = eye[view]
    const far = size / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(far).add(target)
    camera.lookAt(target)
    camera.aspect = width / height
    // le milieu de l'image va au milieu de la place libre, à gauche des mesures
    camera.setViewOffset(width, height, (width * PANEL) / 2, 0, width, height)
    camera.updateMatrixWorld()
  }
  const spot = (x: number, y: number, z: number): [number, number] => {
    const v = new THREE.Vector3(x, y, z).project(camera)
    return [((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height]
  }
  const paint = () => {
    const s = height / 485
    const font = (px: number, weight = 600) => {
      pen.font = `${weight} ${px * s}px system-ui, Roboto, sans-serif`
    }
    const pill = (x: number, y: number, w: number, h: number, color: string, r = 10) => {
      pen.fillStyle = color
      pen.beginPath()
      pen.roundRect(x, y, w, h, r * s)
      pen.fill()
    }
    const write = (text: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left', most?: number) => {
      pen.fillStyle = color
      pen.textAlign = align
      pen.textBaseline = 'alphabetic'
      pen.fillText(text, x, y, most)
    }
    pen.clearRect(0, 0, width, height)
    const list = measures(live)
    if (view === 'simple') {
      pen.fillStyle = '#10161d'
      pen.fillRect(0, 0, width, height)
      const half = width / 2
      const big = Math.min(140 * s, half * 0.27)
      list.slice(0, 2).forEach(({ name, value, note }, i) => {
        const x = i * half + 28 * s
        font(30, 700)
        write(name, x, 128 * s, ['#ffd23f', '#5cc8ff'][i])
        pen.font = `700 ${big}px system-ui, Roboto, sans-serif`
        write(value, x, 262 * s, live.known ? '#ffffff' : '#5d6c7b')
        const after = x + pen.measureText(value).width + 12 * s
        font(32, 600)
        write('mm', after, 262 * s, '#8fa1b3')
        font(24, 500)
        write(note, x, 308 * s, '#a9b8c6', 'left', half - 40 * s)
        if (i) write(edge(live), x, 342 * s, '#a9b8c6', 'left', half - 40 * s)
      })
      pen.fillStyle = '#2c3947'
      pen.fillRect(half, 90 * s, 2 * s, 262 * s)
    }
    // position inconnue : la 3D passe derrière un voile, elle ne montre plus rien de sûr
    if (!live.known && view !== 'simple') {
      pen.fillStyle = 'rgba(16,22,29,.72)'
      pen.fillRect(0, 0, width, height)
    }

    // cotes dans la 3D : de la table à la pointe, de l'axe à la butée
    if (live.known) {
      const pose = drawn(live)
      const r = live.bit / 2
      const side = r + 16
      const cote = (a: [number, number], b: [number, number], color: string, text: string) => {
        pen.strokeStyle = color
        pen.lineWidth = 3 * s
        pen.beginPath()
        pen.moveTo(...a)
        pen.lineTo(...b)
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
        const n = Math.hypot(dx, dy) || 1
        for (const [x, y] of [a, b]) {
          pen.moveTo(x - (dy / n) * 7 * s, y + (dx / n) * 7 * s)
          pen.lineTo(x + (dy / n) * 7 * s, y - (dx / n) * 7 * s)
        }
        pen.stroke()
        font(20, 700)
        const w = pen.measureText(text).width + 18 * s
        const [mx, my] = [(a[0] + b[0]) / 2 + 12 * s, (a[1] + b[1]) / 2]
        const x = Math.min(mx, width * (1 - PANEL) - w - 6 * s)
        pill(x, my - 15 * s, w, 30 * s, color, 8)
        write(text, x + 9 * s, my + 7 * s, '#10161d')
      }
      if (view === 'fraise') {
        const tip = pose.height + pose.stick - 38
        if (Math.abs(tip) > 0.05) cote(spot(side, 0, 0), spot(side, tip, 0), '#ffd23f', list[0].value)
        cote(spot(-side - 10, 0.5, 0), spot(-side - 10, 0.5, -pose.fence), '#5cc8ff', list[1].value)
      }
    }

    // état, en haut à gauche
    const { text, tone } = status(live)
    font(24, 700)
    const wide = pen.measureText(text).width + 58 * s
    pill(14 * s, 14 * s, wide, 42 * s, 'rgba(10,15,21,.82)', 21)
    pen.fillStyle = TONES[tone]
    pen.beginPath()
    pen.arc(36 * s, 35 * s, 8 * s, 0, 2 * Math.PI)
    pen.fill()
    write(text, 54 * s, 43 * s, '#ffffff')

    // mesures, à droite
    const x = width * (1 - PANEL)
    const w = width - x
    if (view !== 'simple') {
      pen.fillStyle = 'rgba(10,15,21,.88)'
      pen.fillRect(x, 0, w, height)
    }
    if (view !== 'simple') list.forEach(({ name, value, note }, i) => {
      const y = i * (height / 3)
      if (i) {
        pen.fillStyle = '#2c3947'
        pen.fillRect(x + 18 * s, y, w - 36 * s, 2 * s)
      }
      font(19, 700)
      write(name, x + 20 * s, y + 32 * s, ['#ffd23f', '#5cc8ff', '#b9f27c'][i])
      font(72, 700)
      write(value, x + w - 66 * s, y + 104 * s, live.known ? '#ffffff' : '#5d6c7b', 'right', w - 86 * s)
      font(26, 600)
      write('mm', x + w - 58 * s, y + 104 * s, '#8fa1b3')
      font(18, 500)
      write(note, x + 20 * s, y + 137 * s, '#a9b8c6', 'left', w - 36 * s)
    })

    // boutons, en bas à gauche
    zones = []
    let left = 14 * s
    for (const [id, label] of [['simple', 'Simple'], ['fraise', 'Fraise'], ['machine', 'Machine'], ['reglages', 'Réglages']] as const) {
      font(21, 600)
      const bw = pen.measureText(label).width + 34 * s
      const [y, h] = [height - 62 * s, 48 * s]
      const on = id === view
      pill(left, y, bw, h, on ? '#e8eef4' : 'rgba(10,15,21,.82)', 12)
      write(label, left + bw / 2, y + 31 * s, on ? '#10161d' : '#e8eef4', 'center')
      zones.push({ id, x: left, y, w: bw, h })
      left += bw + 10 * s
    }
    const say = advice(live)
    if (say) {
      font(19, 600)
      const most = width * (1 - PANEL) - 28 * s
      const bw = Math.min(most, pen.measureText(say).width + 28 * s)
      pill(14 * s, height - 112 * s, bw, 40 * s, tone === 'bad' ? '#ff5a4f' : live.probe ? '#3ecf73' : '#ffb52e', 10)
      write(say, 28 * s, height - 86 * s, '#10161d', 'left', bw - 28 * s)
    }
    texture.needsUpdate = true
  }
  const resize = (w: number, h: number) => {
    ;[width, height] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))]
    ;[paper.width, paper.height] = [width, height]
    // une texture ne change pas de taille : on en refait une
    texture.dispose()
    texture = new THREE.CanvasTexture(paper)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.generateMipmaps = false
    texture.minFilter = THREE.LinearFilter
    glass.map = texture
    glass.needsUpdate = true
    dirty = true
  }
  resize(width, height)

  return {
    set: (next: Live) => {
      live = next
      dirty = true
    },
    resize,
    get dirty() {
      return dirty
    },
    /** Dessine l'écran entier, dans la page ou dans une texture (`target`). */
    render: (renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) => {
      dirty = false
      const { height: h, stick, fence } = drawn(live)
      model.move(h, fence, live.bit, stick)
      aim()
      paint()
      const [before, clear] = [renderer.getRenderTarget(), renderer.autoClear]
      renderer.setRenderTarget(target)
      renderer.autoClear = true
      if (view !== 'simple') {
        renderer.render(scene, camera)
        renderer.autoClear = false
      }
      renderer.render(over, flatEye)
      renderer.autoClear = clear
      renderer.setRenderTarget(before)
    },
    /** Bouton touché, en parts de l'écran depuis le coin en haut à gauche. */
    press: (u: number, v: number): Zone | null => {
      const [x, y] = [u * width, v * height]
      const hit = zones.find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h)?.id ?? null
      if (hit && hit !== 'reglages') {
        // un deuxième appui remet la vue de départ
        if (hit === view && hit !== 'simple') eye = { ...eye, [hit]: eyes()[hit] }
        view = hit
        dirty = true
      }
      return hit
    },
    show: (next: View) => {
      view = next
      dirty = true
    },
    turn: (dx: number, dy: number) => {
      if (view === 'simple') return
      const e = eye[view]
      e.yaw -= dx * 3
      e.pitch = THREE.MathUtils.clamp(e.pitch + dy * 2, -0.5, 1.5)
      dirty = true
    },
    zoom: (k: number) => {
      if (view === 'simple') return
      const e = eye[view]
      e.size = THREE.MathUtils.clamp(e.size * k, 50, 1600)
      dirty = true
    },
  }
}
export type Screen = ReturnType<typeof createScreen>
