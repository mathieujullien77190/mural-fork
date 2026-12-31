import * as THREE from 'three'
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { canvasTexture } from './materials.ts'

/** Une mesure, en mm : à vol d'oiseau, puis dans chaque sens. */
export interface Measure { distance: number; width: number; height: number; depth: number }
/** Points de l'écran, en pixels depuis le coin de la vue. */
interface Spot { x: number; y: number }
interface View { camera: THREE.PerspectiveCamera; width: number; height: number; meshes: () => THREE.Mesh[] }

const known = new WeakMap<THREE.Mesh, { from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute; version: number; corners: Float32Array }>()
/** Coins d'une pièce, dans son repère : les bouts de ses arêtes dessinées, sinon tous ses points. */
const cornersOf = (mesh: THREE.Mesh): Float32Array => {
  const lines = mesh.children.find((c): c is THREE.LineSegments => c instanceof THREE.LineSegments)
  const { position } = (lines ?? mesh).geometry.attributes
  // un câble ou une courroie change de forme : ses coins d'avant ne valent plus rien
  const version = position instanceof THREE.BufferAttribute ? position.version : position.data.version
  const seen = known.get(mesh)
  if (seen?.from === position && seen.version === version) return seen.corners
  const [keys, at, p] = [new Set<string>(), [] as number[], new THREE.Vector3()]
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    if (lines) p.applyMatrix4(lines.matrix)
    const key = p.toArray().map((v) => Math.round(v * 100)).join()
    if (keys.has(key)) continue
    keys.add(key)
    at.push(p.x, p.y, p.z)
  }
  const corners = new Float32Array(at)
  known.set(mesh, { from: position, version, corners })
  return corners
}
const ray = new THREE.Raycaster()
/** Le coin visible le plus près du pointeur, à `reach` pixels au plus. */
export const cornerAt = ({ camera, width, height, meshes }: View, { x, y }: Spot, reach: number): THREE.Vector3 | null => {
  const list = meshes()
  // un coin vu contre le vide se vise souvent juste à côté de sa pièce
  const near = new Set<THREE.Mesh>()
  const o = reach * 0.6
  for (const [dx, dy] of [[0, 0], [-o, -o], [o, -o], [-o, o], [o, o]]) {
    ray.setFromCamera(new THREE.Vector2(((x + dx) / width) * 2 - 1, 1 - ((y + dy) / height) * 2), camera)
    const hit = ray.intersectObjects(list, false)[0]
    if (hit) near.add(hit.object as THREE.Mesh)
  }
  const found: { p: THREE.Vector3; gap: number; far: number }[] = []
  const [p, s] = [new THREE.Vector3(), new THREE.Vector3()]
  for (const mesh of near) {
    const at = cornersOf(mesh)
    for (let i = 0; i < at.length; i += 3) {
      p.set(at[i], at[i + 1], at[i + 2]).applyMatrix4(mesh.matrixWorld)
      s.copy(p).project(camera)
      if (Math.abs(s.z) > 1) continue
      const gap = Math.hypot(((s.x + 1) / 2) * width - x, ((1 - s.y) / 2) * height - y)
      if (gap <= reach) found.push({ p: p.clone(), gap, far: p.distanceTo(camera.position) })
    }
  }
  found.sort((a, b) => a.gap - b.gap || a.far - b.far)
  // caché derrière une autre pièce : on ne le prend pas
  for (const { p: corner, far } of found.slice(0, 24)) {
    ray.set(camera.position, corner.clone().sub(camera.position).normalize())
    const hit = ray.intersectObjects(list, false)[0]
    if (!hit || hit.distance > far - 1.5) return corner
  }
  return null
}

const COLOR = 0x0b5cad
const over = { color: COLOR, depthTest: false, transparent: true, toneMapped: false }
/** Outil de mesure : un clic par coin, le trait suit entre les deux. `tell` : la mesure faite, ou rien. */
export const createMeasure = (view: View, format: (mm: number) => string, tell: (m: Measure | null) => void) => {
  const group = new THREE.Group()
  const dot = canvasTexture(64, 64, (c) => {
    c.beginPath()
    c.arc(32, 32, 22, 0, 2 * Math.PI)
    c.fillStyle = '#ffffff'
    c.fill()
    c.lineWidth = 12
    c.strokeStyle = '#0b5cad'
    c.stroke()
  })
  const mark = () => {
    const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, depthTest: false, sizeAttenuation: false, toneMapped: false }))
    o.scale.setScalar(0.013)
    o.renderOrder = 21
    o.visible = false
    group.add(o)
    return o
  }
  const [first, second] = [mark(), mark()]
  const line = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), new THREE.MeshBasicMaterial(over))
  line.renderOrder = 20
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, sizeAttenuation: false, toneMapped: false }))
  label.renderOrder = 22
  group.add(line, label)
  let [from, to]: (THREE.Vector3 | null)[] = [null, null]
  let done = false
  let written = ''

  /** Le trait garde la même épaisseur à l'écran. */
  const thin = () => {
    if (from && to) line.scale.set(1, 0, 1).multiplyScalar(view.camera.position.distanceTo(line.position) * 0.0011).setY(from.distanceTo(to))
  }
  const draw = (hover: THREE.Vector3 | null) => {
    first.visible = Boolean(from ?? hover)
    first.position.copy(from ?? hover ?? first.position)
    second.visible = Boolean(from && to)
    line.visible = label.visible = Boolean(from && to && from.distanceTo(to) > 0.01)
    if (!from || !to) return
    second.position.copy(to)
    line.position.copy(from).lerp(to, 0.5)
    line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())
    thin()
    label.position.copy(line.position)
    const text = format(from.distanceTo(to))
    if (text === written) return
    written = text
    const [w, h] = [text.length * 26 + 40, 64]
    label.material.map?.dispose()
    label.material.map = canvasTexture(w, h, (c) => {
      c.fillStyle = '#ffffff'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#0b5cad'
      c.font = '600 44px system-ui, sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(text, w / 2, h / 2 + 2)
    })
    label.material.needsUpdate = true
    label.scale.set((0.022 * w) / h, 0.022, 1)
    // au-dessus du trait, pas dessus
    label.center.set(0.5, -0.4)
  }
  const clear = () => {
    from = to = null
    done = false
    draw(null)
    tell(null)
  }
  draw(null)
  return {
    group,
    clear,
    thin,
    busy: () => Boolean(from),
    hover: (at: Spot, reach: number) => {
      if (done) return
      const corner = cornerAt(view, at, reach)
      if (from) to = corner
      draw(corner)
    },
    click: (at: Spot, reach: number) => {
      const corner = cornerAt(view, at, reach)
      if (!corner) return
      if (done || !from) {
        clear()
        from = corner
      } else {
        // deux fois le même coin : le deuxième clic est de trop
        if (corner.distanceTo(from) < 0.01) return
        to = corner
        done = true
        const d = to.clone().sub(from)
        tell({ distance: d.length(), width: Math.abs(d.x), height: Math.abs(d.y), depth: Math.abs(d.z) })
      }
      draw(corner)
    },
  }
}

interface Ruler {
  host: HTMLElement
  canvas: HTMLElement
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  /** Les pièces visibles. */
  meshes: () => THREE.Mesh[]
  redraw: () => void
}
/** Les objets visibles sous `root` que `keep` accepte. */
export const visibleMeshes = (root: THREE.Object3D, keep: (m: THREE.Mesh) => boolean): THREE.Mesh[] => {
  const out: THREE.Mesh[] = []
  root.traverseVisible((o) => {
    if (o instanceof THREE.Mesh && keep(o)) out.push(o)
  })
  return out
}
/** Outil de mesure d'une vue 3D, avec sa souris, son doigt et la touche Échap. */
export const createRuler = ({ host, canvas, camera, controls, meshes, redraw }: Ruler) => {
  let on = false
  let tell: (m: Measure | null) => void = () => {}
  const format = (mm: number) => `${mm.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mm`
  const tool = createMeasure({ camera, get width() { return host.clientWidth }, get height() { return host.clientHeight }, meshes }, format, (m) => tell(m))
  controls.addEventListener('change', tool.thin)
  const spot = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const reach = (e: PointerEvent) => (e.pointerType === 'touch' ? 40 : 22)
  let waiting = false
  canvas.addEventListener('pointermove', (e) => {
    if (!on || e.buttons || waiting) return
    waiting = true
    requestAnimationFrame(() => {
      waiting = false
      if (!on) return
      tool.hover(spot(e), reach(e))
      redraw()
    })
  })
  let pressed = [0, 0]
  canvas.addEventListener('pointerdown', (e) => {
    pressed = [e.clientX, e.clientY]
  })
  canvas.addEventListener('pointerup', (e) => {
    if (!on || e.button === 1 || Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > (e.pointerType === 'touch' ? 12 : 4)) return
    if (e.button === 2) tool.clear()
    else tool.click(spot(e), reach(e))
    redraw()
  })
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !on) return
    tool.clear()
    redraw()
  })
  return {
    group: tool.group,
    /** En train de mesurer : les clics ne sont plus pour les fiches. */
    on: () => on,
    clear: tool.clear,
    /** Une pièce a bougé : la mesure commencée ou faite n'est plus juste. */
    moved: () => {
      if (tool.busy()) tool.clear()
    },
    /** Allume ou éteint l'outil ; `to` reçoit chaque mesure, ou rien quand elle s'efface. */
    use: (now: boolean, to: (m: Measure | null) => void) => {
      on = now
      tell = to
      tool.clear()
      canvas.style.cursor = on ? 'crosshair' : ''
      redraw()
    },
  }
}
