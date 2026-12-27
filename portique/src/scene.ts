import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import type { Layout } from './calc/layout.ts'
import type { Path } from './calc/motion.ts'
import { createMachine, type Machine, type Part } from './machine.ts'

export type View = 'wall' | 'pen' | 'top' | 'bottom' | 'weight'
/** Largeur du trait de feutre (mm). */
const INK = 3

/** Étiquette lisible de partout : un texte sur fond clair. */
const label = (text: string, color: string) => {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 128
  const g = c.getContext('2d')
  if (!g) throw new Error('canevas 2D indisponible')
  g.font = '600 76px system-ui, sans-serif'
  const w = g.measureText(text).width + 48
  g.fillStyle = '#faf7f2'
  g.beginPath()
  g.roundRect(512 - w / 2, 8, w, 112, 24)
  g.fill()
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 512, 66)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }))
  s.scale.set(960, 120, 1)
  return s
}

export const createScene = (host: HTMLElement) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.95
  host.append(renderer.domElement)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0xdcd8d0)
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture
  scene.environmentIntensity = 0.6
  pmrem.dispose()
  const sun = new THREE.DirectionalLight(0xfff1de, 2.4)
  sun.castShadow = true
  sun.shadow.mapSize.set(4096, 4096)
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 2
  scene.add(sun, sun.target)

  const camera = new THREE.PerspectiveCamera(32, 1, 30, 40000)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.minDistance = 120
  controls.maxDistance = 15000

  /** Tout ce qui dépend du mur : refait quand ses mesures changent. Origine : le coin haut gauche du mur. */
  let root = new THREE.Group()
  let machine: Machine | null = null
  let layout: Layout | null = null
  let ink: LineSegments2 | null = null
  let count: number[] = []
  let path: Path | null = null
  let view: View = 'wall'
  let followed: THREE.Vector3 | null = null
  let dirty = true
  const redraw = () => {
    dirty = true
  }
  controls.addEventListener('change', redraw)

  const inkLine = new LineMaterial({ color: 0x15161a, linewidth: 1.5 })
  const zoneLine = new LineMaterial({ color: 0x1f5f99, linewidth: 2, dashed: true, dashSize: 30, gapSize: 20 })
  const live = new LineSegments2(new LineSegmentsGeometry().setPositions([0, 0, 0, 0, 0, 0]), inkLine)
  live.frustumCulled = false

  const setWall = (l: Layout) => {
    scene.remove(root)
    machine?.dispose()
    root.traverse((o) => {
      if (o instanceof THREE.Sprite) o.material.map?.dispose()
    })
    root = new THREE.Group()
    layout = l
    path = null
    ink = null
    const { width: w, height: h } = l.wall
    root.position.set(-w / 2, h / 2, 0)
    const plaster = new THREE.MeshStandardMaterial({ color: 0xf0ede7, roughness: 0.95 })
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 100), plaster)
    wall.position.set(w / 2, -h / 2, -50)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 1600, 40, 1800), new THREE.MeshStandardMaterial({ color: 0xb08a5e, roughness: 0.75 }))
    floor.position.set(w / 2, -h - 20, 800)
    for (const m of [wall, floor]) m.receiveShadow = true
    root.add(wall, floor)
    machine = createMachine(l)
    root.add(machine.group)
    const { x, y, width: aw, height: ah } = l.area
    const zone = new LineSegments2(new LineSegmentsGeometry().setPositions([x, -y, 1, x + aw, -y, 1, x + aw, -y, 1, x + aw, -y - ah, 1, x + aw, -y - ah, 1, x, -y - ah, 1, x, -y - ah, 1, x, -y, 1]), zoneLine)
    zone.computeLineDistances()
    zone.name = 'zone'
    const cm = (v: number) => Math.round(v / 10).toLocaleString('fr-FR')
    const tags = [label(`Mur : ${cm(w)} × ${cm(h)} cm`, '#9a4f1c'), label(`Zone dessinée : ${cm(aw)} × ${cm(ah)} cm`, '#1f5f99')]
    tags[0].position.set(w * 0.27, 110, 20)
    tags[1].position.set(w * 0.73, 110, 20)
    tags.forEach((t) => (t.name = 'zone'))
    root.add(zone, ...tags, live)
    live.visible = false
    scene.add(root)
    const r = Math.max(w, h) * 0.62
    sun.position.set(-w * 0.25, h * 0.75, 2600)
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 200, far: 6000 })
    sun.shadow.camera.updateProjectionMatrix()
    machine.move(x, y, 5)
    aim(view)
  }

  /** Le dessin à tracer, ou rien. */
  const setPath = (p: Path | null) => {
    if (ink) {
      root.remove(ink)
      ink.geometry.dispose()
      ink = null
    }
    path = p
    live.visible = false
    redraw()
    if (!p) return
    const pos: number[] = []
    count = [0]
    for (let i = 1; i < p.x.length; i++) {
      if (p.down[i]) pos.push(p.x[i - 1], -p.y[i - 1], 0.8, p.x[i], -p.y[i], 0.8)
      count.push(pos.length / 6)
    }
    if (!pos.length) return
    ink = new LineSegments2(new LineSegmentsGeometry().setPositions(pos), inkLine)
    ink.frustumCulled = false
    ink.visible = false
    root.add(ink)
  }

  /** Place le feutre ; `index` : dernier point atteint du trajet. */
  const move = (x: number, y: number, down: boolean, index = -1) => {
    machine?.move(x, y, down ? 0 : 5)
    if (ink && index >= 0) {
      ink.geometry.instanceCount = count[index]
      ink.visible = count[index] > 0
    }
    live.visible = Boolean(path && down && index >= 0)
    if (path && live.visible) {
      const start = live.geometry.attributes.instanceStart as THREE.InterleavedBufferAttribute
      start.setXYZ(0, path.x[index], -path.y[index], 0.8)
      const end = live.geometry.attributes.instanceEnd as THREE.InterleavedBufferAttribute
      end.setXYZ(0, x, -y, 0.8)
      start.data.needsUpdate = true
    }
    redraw()
  }

  const anchor = (): THREE.Vector3 | null => {
    if (!machine || !layout || view === 'wall') return null
    const v = new THREE.Vector3()
    if (view === 'pen') return machine.pen.getWorldPosition(v)
    if (view === 'weight') return machine.weight.getWorldPosition(v)
    machine.carriage.getWorldPosition(v)
    v.y -= view === 'top' ? layout.rail.top : layout.rail.bottom
    return v
  }
  const look = (target: THREE.Vector3, size: number, from: THREE.Vector3) => {
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, camera.aspect)
    controls.target.copy(target)
    camera.position.copy(target).addScaledVector(from.normalize(), size / 2 / half)
    controls.update()
    redraw()
  }
  const aim = (v: View) => {
    view = v
    scene.updateMatrixWorld(true)
    followed = anchor()
    if (followed) return look(followed, 420, new THREE.Vector3(0.75, 0.35, 1))
    if (!layout) return
    const { width: w, height: h } = layout.wall
    const wide = Math.max(h + 420, (w + 260) / Math.max(1, camera.aspect))
    look(new THREE.Vector3(0, 40, 0), camera.aspect < 1 ? w + 260 : wide, new THREE.Vector3(0.12, 0.05, 1))
  }
  /** Va voir une pièce de près. */
  const visit = (id: string) => {
    if (!machine) return
    const b = machine.locate(id)
    if (b.isEmpty()) return
    view = 'wall'
    followed = null
    look(b.getCenter(new THREE.Vector3()), Math.max(320, Math.min(3200, b.getSize(new THREE.Vector3()).length() * 1.3)), new THREE.Vector3(0.6, 0.3, 1))
  }

  const ray = new THREE.Raycaster()
  const pick = (e: MouseEvent): Part | null => {
    if (!machine) return null
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    return (ray.intersectObject(machine.group, true)[0]?.object.userData.part as Part | undefined) ?? null
  }

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(w, h)
    const first = camera.aspect === 1
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (first) aim(view)
    redraw()
  }
  new ResizeObserver(resize).observe(host)

  let tick: (seconds: number) => void = () => {}
  let last = performance.now()
  renderer.setAnimationLoop((now: number) => {
    const seconds = Math.min(0.1, (now - last) / 1000)
    last = now
    if (!host.clientWidth) return
    tick(seconds)
    controls.update()
    if (!dirty) return
    dirty = false
    scene.updateMatrixWorld(true)
    const at = anchor()
    if (at && followed) {
      const d = at.clone().sub(followed)
      controls.target.add(d)
      camera.position.add(d)
      camera.updateMatrixWorld()
    }
    followed = at
    // trait à sa vraie largeur de près, toujours visible de loin
    const pixels = host.clientHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(controls.target))
    inkLine.linewidth = Math.max(1.1, INK * pixels)
    renderer.render(scene, camera)
  })

  return {
    canvas: renderer.domElement,
    setWall,
    setPath,
    move,
    aim,
    visit,
    pick,
    showZone: (on: boolean) => {
      root.children.forEach((o) => {
        if (o.name === 'zone') o.visible = on
      })
      redraw()
    },
    onFrame: (f: (seconds: number) => void) => {
      tick = f
    },
  }
}
