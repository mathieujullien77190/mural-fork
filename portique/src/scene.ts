import * as THREE from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { takeFrom, type CadMesh } from '#lib/cad'
import { createDimensions, createHighlight, createRuler, createStudio, quality, visibleMeshes, type Dimension } from '#lib/three'
import { cm } from '#lib/ui'
import { COLORS } from './calc/colors.ts'
import { HOLDER, OUTLET, PEN, SIDE, type Layout, HOLE, plugPlaces } from './calc/layout.ts'
import type { GantryPath } from './calc/motion.ts'
import { BUMP, type Relief } from './calc/relief.ts'
import { createMachine, type Machine, type Part, type Unit } from './machine.ts'

/** Largeur du trait de feutre (mm). */
const INK = 3
/** Un trait long suit les bosses par morceaux de cette longueur (mm). */
const PIECE = 25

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

/** Surface bosselée : relief à l'échelle, teinté car 3 mm ne se voient pas de loin. Creux bleus, bosses rouges. */
const bumpy = ({ x, y, width, height, columns, rows, values }: Relief) => {
  const g = new THREE.PlaneGeometry(width, height, columns, rows).translate(x + width / 2, -y - height / 2, 0)
  const [plain, high, low, c] = [0xf0ede7, 0xe0705a, 0x5b8fd0, 0].map((v) => new THREE.Color(v))
  const tint = new Float32Array(values.length * 3)
  values.forEach((v, i) => {
    g.attributes.position.setZ(i, v)
    c.copy(plain).lerp(v > 0 ? high : low, (Math.abs(v) / BUMP) * 0.75).toArray(tint, i * 3)
  })
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  g.computeVertexNormals()
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }))
}

/** Cotes d'encombrement, dans le repère du mur ; `deep` : ce qui dépasse le plus du mur. */
const dimensionsOf = (l: Layout, deep: number): Dimension[] => {
  type P = Dimension['from']
  const [left, right] = [l.rail.x - SIDE.width, l.rail.x + l.rail.length + SIDE.width]
  const [top, bottom] = [-l.mast.y, -l.mast.y - l.mast.length]
  const { x, y, width, height } = l.area
  const list: [string, P, P, P][] = [
    ['Largeur', [left, bottom, 40], [right, bottom, 40], [0, -60, 40]],
    ['Hauteur', [right, bottom, 40], [right, top, 40], [90, 0, 40]],
    ['Entre les rails', [l.rail.x, -l.rail.bottom, 40], [l.rail.x, -l.rail.top, 40], [-140, 0, 40]],
    ['Dessin, largeur', [x, -y - height, 0], [x + width, -y - height, 0], [0, 60, 100]],
    ['Dessin, hauteur', [x, -y - height, 0], [x, -y, 0], [60, 0, 100]],
    ['Épaisseur', [right, bottom, 0], [right, bottom, deep], [30, 0, 0]],
  ]
  return list.map(([name, from, to, off]) => ({ label: `${name} : ${(Math.hypot(...to.map((v, i) => v - from[i])) / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} cm`, from, to, off }))
}

/** Vue 3D du mur et de sa machine. `modules` : pièces détaillées, chargées avant. */
export const createScene = (host: HTMLElement, modules: CadMesh[]) => {
  const take = takeFrom(modules)
  const { renderer, scene, camera, controls } = createStudio(host, { background: 0xdcd8d0, light: 0.6, near: 30, far: 40000, closest: 120, farthest: 15000 })
  const sun = new THREE.DirectionalLight(0xfff1de, 2.4)
  sun.castShadow = true
  sun.shadow.mapSize.set(quality.shadow, quality.shadow)
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 2
  scene.add(sun, sun.target)

  /** Tout ce qui dépend du mur : refait quand ses mesures changent. Origine : le coin haut gauche du mur. */
  let root = new THREE.Group()
  let machine: Machine | null = null
  let layout: Layout | null = null
  let relief: Relief | null = null
  let onSurface: (mm: number | null) => void = () => {}
  const surface = (x: number, y: number) => relief?.at(x, y) ?? 0
  /** Ce que l'utilisateur a caché : pièces entières et éléments. Gardé quand la vue est refaite. */
  const [hiddenParts, hiddenUnits] = [new Set<string>(), new Set<string>()]
  const toggle = (set: Set<string>, key: string, on: boolean) => {
    if (on) set.delete(key)
    else set.add(key)
    machine?.hide(hiddenParts, hiddenUnits)
    redraw()
  }
  const highlight = createHighlight()
  /** Pièce en orange, et lequel de ses endroits on regarde. */
  let seen: { id: string; index: number } | null = null
  const unlight = () => {
    seen = null
    highlight.clear()
    redraw()
  }
  let ink: LineSegments2 | null = null
  let count: number[] = []
  let path: GantryPath | null = null
  let dirty = true
  const redraw = () => {
    dirty = true
  }
  controls.addEventListener('change', redraw)

  const inkLine = new LineMaterial({ vertexColors: true, linewidth: 1.5 })
  const zoneLine = new LineMaterial({ color: 0x1f5f99, linewidth: 2, dashed: true, dashSize: 30, gapSize: 20 })
  const live = new LineSegments2(new LineSegmentsGeometry().setPositions([0, 0, 0, 0, 0, 0]).setColors([0, 0, 0, 0, 0, 0]), inkLine)
  live.frustumCulled = false

  // mesure : elle s'accroche aux coins des pièces visibles
  const ruler = createRuler({ host, canvas: renderer.domElement, camera, controls, meshes: () => (machine ? visibleMeshes(machine.group, (m) => Boolean(m.userData.part)) : []), redraw })
  scene.add(ruler.group)
  let sizes = new THREE.Group()
  let sized = false

  /** `bumps` : relief du mur, ou rien s'il est plat. */
  const setWall = (l: Layout, bumps: Relief | null) => {
    const same = layout?.wall.width === l.wall.width && layout.wall.height === l.wall.height
    relief = bumps
    scene.remove(root)
    machine?.dispose()
    root.traverse((o) => {
      if (o instanceof THREE.Sprite) o.material.map?.dispose()
      if (o.name === 'wall' && o instanceof THREE.Mesh) o.geometry.dispose()
    })
    root = new THREE.Group()
    layout = l
    path = null
    ink = null
    const { width: w, height: h } = l.wall
    root.position.set(-w / 2, h / 2, 0)
    const plaster = new THREE.MeshStandardMaterial({ color: 0xf0ede7, roughness: 0.95 })
    // percé à chaque cheville, de la largeur de sa collerette : deux faces au même endroit scintilleraient
    const outline = new THREE.Shape([[0, 0], [w, 0], [w, -h], [0, -h]].map(([x, y]) => new THREE.Vector2(x, y)))
    outline.holes = plugPlaces(l).map(({ x, y }) => new THREE.Path().absarc(x, -y, HOLE.plugWidth / 2 + 0.65, 0, 2 * Math.PI, true))
    // la partie bosselée remplace le plat entre les rails
    if (bumps) outline.holes.push(new THREE.Path([[0, 0], [0, bumps.height], [bumps.width, bumps.height], [bumps.width, 0]].map(([x, y]) => new THREE.Vector2(bumps.x + x, -bumps.y - y))))
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 45, bevelEnabled: false, curveSegments: 24 }), plaster)
    wall.position.z = -45
    // le reste de l'épaisseur est plein : vu de derrière, le mur n'a ni trou ni creux
    const rear = new THREE.Mesh(new THREE.BoxGeometry(w, h, 55), plaster)
    rear.position.set(w / 2, -h / 2, -72.5)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 1600, 40, 1800), new THREE.MeshStandardMaterial({ color: 0xb08a5e, roughness: 0.75 }))
    floor.position.set(w / 2, -h - 20, 800)
    // un bout du mur voisin, plus sombre, pour la prise : hors de la zone dessinée
    const next = new THREE.Mesh(new THREE.BoxGeometry(2 * OUTLET.x, h, 100), new THREE.MeshStandardMaterial({ color: 0xd3cdc2, roughness: 0.95 }))
    next.position.set(w + OUTLET.x, -h / 2, -50.5)
    const front = bumps ? [bumpy(bumps)] : []
    for (const m of [wall, rear, next, floor, ...front]) m.receiveShadow = true
    for (const m of [wall, rear, next, ...front]) m.name = 'wall'
    root.add(wall, rear, next, floor, ...front)
    machine = createMachine(l, take)
    machine.hide(hiddenParts, hiddenUnits)
    // la machine est neuve : ses pièces ne sont plus celles qui étaient en orange
    unlight()
    machine.paint(COLORS[0])
    root.add(machine.group)
    const { x, y, width: aw, height: ah } = l.area
    const edge = bumps ? BUMP + 1 : 1 // devant les bosses
    const zone = new LineSegments2(new LineSegmentsGeometry().setPositions([x, -y, edge, x + aw, -y, edge, x + aw, -y, edge, x + aw, -y - ah, edge, x + aw, -y - ah, edge, x, -y - ah, edge, x, -y - ah, edge, x, -y, edge]), zoneLine)
    zone.computeLineDistances()
    zone.name = 'zone'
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
    machine.move(l.travel.x, l.travel.y, PEN.lift)
    ruler.moved()
    sizes.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose()
    })
    root.updateMatrixWorld(true)
    const box = new THREE.Box3()
    for (const id of ['chariot-haut', 'chariot-bas', 'chariot-feutre', 'feutre', 'moteur-haut', 'moteur-bas', 'moteur-feutre', 'carte', 'coque']) for (const m of machine.meshesOf(id)) box.expandByObject(m)
    sizes = createDimensions(dimensionsOf(l, box.max.z), 2)
    sizes.visible = sized
    root.add(sizes)
    if (same) redraw() // la caméra reste où elle est
    else home()
  }

  /** Point du trait, posé sur le mur. */
  const onWall = (x: number, y: number): [number, number, number] => [x + HOLDER.x, -y, surface(x + HOLDER.x, y) + 0.8]
  /** Morceaux du segment qui arrive au point `i` : un seul sur un mur plat. */
  const pieces = (p: GantryPath, i: number) => (relief ? Math.max(1, Math.ceil(Math.hypot(p.x[i] - p.x[i - 1], p.y[i] - p.y[i - 1]) / PIECE)) : 1)

  /** Le dessin à tracer, ou rien. */
  const setPath = (p: GantryPath | null) => {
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
    const tint: number[] = []
    const rgb = COLORS.map((c) => new THREE.Color(c).toArray())
    count = [0]
    for (let i = 1; i < p.x.length; i++) {
      if (p.down[i]) {
        const n = pieces(p, i)
        const spot = (k: number) => onWall(p.x[i - 1] + ((p.x[i] - p.x[i - 1]) * k) / n, p.y[i - 1] + ((p.y[i] - p.y[i - 1]) * k) / n)
        for (let k = 0; k < n; k++) {
          pos.push(...spot(k), ...spot(k + 1))
          tint.push(...rgb[p.pen[i]], ...rgb[p.pen[i]])
        }
      }
      count.push(pos.length / 6)
    }
    if (!pos.length) return
    ink = new LineSegments2(new LineSegmentsGeometry().setPositions(pos).setColors(tint), inkLine)
    ink.frustumCulled = false
    ink.visible = false
    root.add(ink)
  }

  /** Place le chariot du feutre ; `down` : feutre posé ; `pen` : couleur en place ; `index` : dernier point atteint du trajet. */
  const move = (x: number, y: number, down: boolean, pen: number, index = -1) => {
    machine?.move(x, y, down ? 0 : PEN.lift, surface(x + HOLDER.x, y))
    ruler.moved()
    onSurface(relief && surface(x + HOLDER.x, y))
    machine?.paint(COLORS[pen])
    live.visible = Boolean(path && down && index >= 0)
    // segment en cours : ses morceaux finis sont déjà dans le trait, `live` ne dessine que le dernier
    let [fromX, fromY, done] = [0, 0, 0]
    if (path && live.visible) {
      ;[fromX, fromY] = [path.x[index], path.y[index]]
      if (index + 1 < path.x.length) {
        const [dx, dy, n] = [path.x[index + 1] - fromX, path.y[index + 1] - fromY, pieces(path, index + 1)]
        done = Math.min(n - 1, Math.floor((Math.hypot(x - fromX, y - fromY) / (Math.hypot(dx, dy) || 1)) * n))
        fromX += (dx * done) / n
        fromY += (dy * done) / n
      }
    }
    if (ink && index >= 0) {
      ink.geometry.instanceCount = count[index] + done
      ink.visible = count[index] + done > 0
    }
    if (path && live.visible) {
      const c = new THREE.Color(COLORS[pen])
      for (const name of ['instanceColorStart', 'instanceColorEnd']) (live.geometry.attributes[name] as THREE.InterleavedBufferAttribute).setXYZ(0, c.r, c.g, c.b)
      ;(live.geometry.attributes.instanceColorStart as THREE.InterleavedBufferAttribute).data.needsUpdate = true
      const start = live.geometry.attributes.instanceStart as THREE.InterleavedBufferAttribute
      start.setXYZ(0, ...onWall(fromX, fromY))
      const end = live.geometry.attributes.instanceEnd as THREE.InterleavedBufferAttribute
      end.setXYZ(0, ...onWall(x, y))
      start.data.needsUpdate = true
    }
    redraw()
  }

  /** Déplacement de la caméra en cours, vers une pièce. */
  let flight: { from: THREE.Vector3[]; to: THREE.Vector3[]; done: number } | null = null
  const land = () => {
    flight = null
  }
  controls.addEventListener('start', land)
  host.addEventListener('wheel', land, { capture: true, passive: true })
  const fly = (seconds: number) => {
    if (!flight) return
    flight.done = Math.min(1, flight.done + seconds / 0.7)
    const k = THREE.MathUtils.smoothstep(flight.done, 0, 1)
    controls.target.lerpVectors(flight.from[0], flight.to[0], k)
    camera.position.lerpVectors(flight.from[1], flight.to[1], k)
    if (flight.done === 1) land()
    redraw()
  }
  const look = (target: THREE.Vector3, size: number, from: THREE.Vector3) => {
    land()
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, camera.aspect)
    controls.target.copy(target)
    camera.position.copy(target).addScaledVector(from.normalize(), size / 2 / half)
    controls.update()
    redraw()
  }
  /** Vue de départ : tout le mur. */
  const home = () => {
    unlight()
    if (!layout) return
    const { width: w, height: h } = layout.wall
    const wide = Math.max(h + 420, (w + 4 * OUTLET.x + 160) / Math.max(1, camera.aspect))
    look(new THREE.Vector3(0, 40, 0), camera.aspect < 1 ? w + 260 : wide, new THREE.Vector3(0.12, 0.05, 1))
  }
  /** Met une pièce en orange et va la voir de près. Encore une fois : l'endroit suivant, si elle est à plusieurs. `glow` : en orange, ou non. */
  const visit = (id: string, glow = true): { index: number; total: number } | null => {
    if (!machine) return null
    const spots = machine.locate(id)
    if (!spots.length) return null
    const index = seen?.id === id ? (seen.index + 1) % spots.length : 0
    seen = { id, index }
    highlight.set(glow ? machine.meshesOf(id) : [])
    const from = [controls.target.clone(), camera.position.clone()]
    const b = spots[index]
    look(b.getCenter(new THREE.Vector3()), THREE.MathUtils.clamp(b.getSize(new THREE.Vector3()).length() * 1.4, 160, 3200), new THREE.Vector3(0.6, 0.3, 1))
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      flight = { from, to: [controls.target.clone(), camera.position.clone()], done: 0 }
      controls.target.copy(from[0])
      camera.position.copy(from[1])
    }
    return { index, total: spots.length }
  }
  /** Met en orange le morceau cliqué, sans bouger la vue. */
  const light = (u: Unit) => {
    seen = null
    highlight.set(machine ? visibleMeshes(machine.group, (m) => (m.userData.unit as Unit | undefined)?.key === u.key) : [])
    redraw()
  }
  // un clic à côté des pièces, sans tourner la vue, enlève l'orange
  let press = [0, 0]
  renderer.domElement.addEventListener('pointerdown', (e) => {
    press = [e.clientX, e.clientY]
  })
  renderer.domElement.addEventListener('click', (e) => {
    if (!ruler.on() && Math.hypot(e.clientX - press[0], e.clientY - press[1]) <= 4 && !pick(e)) unlight()
  })

  const ray = new THREE.Raycaster()
  const pick = (e: MouseEvent): { part: Part; unit: Unit } | null => {
    if (!machine || ruler.on()) return null
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    // le lancer de rayon ignore `visible` : ce qui est caché laisse voir derrière
    const hit = ray.intersectObject(machine.group, true).find((h) => h.object.userData.part && h.object.visible)
    return hit ? { part: hit.object.userData.part as Part, unit: hit.object.userData.unit as Unit } : null
  }

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setPixelRatio(quality.ratio())
    renderer.setSize(w, h)
    const first = camera.aspect === 1
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (first) home()
    redraw()
  }
  new ResizeObserver(resize).observe(host)

  let tick: (seconds: number) => void = () => {}
  let last = performance.now()
  renderer.setAnimationLoop((now: number) => {
    // image lente : son temps compte en entier, sinon la lecture prend du retard. Au-delà d'une seconde, l'onglet était caché : on reprend où on en était
    const passed = Math.max(0, now - last) / 1000
    const seconds = passed > 1 ? 0 : passed
    last = now
    if (!host.clientWidth) return
    tick(seconds)
    fly(seconds)
    controls.update()
    if (!dirty) return
    dirty = false
    highlight.sync()
    scene.updateMatrixWorld(true)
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
    visit,
    pick,
    light,
    unlight,
    /** Outil de mesure, allumé ou éteint. */
    measure: ruler.use,
    showSizes: (on: boolean) => {
      sizes.visible = sized = on
      redraw()
    },
    /** Noms des morceaux d'une pièce. */
    labelsOf: (id: string) => (machine?.meshesOf(id) ?? []).map((m) => (m.userData.unit as Unit).label),
    showPart: (id: string, on: boolean) => toggle(hiddenParts, id, on),
    showUnit: (u: Unit, on: boolean) => toggle(hiddenUnits, u.key, on),
    showZone: (on: boolean) => {
      root.children.forEach((o) => {
        if (o.name === 'zone') o.visible = on
      })
      redraw()
    },
    showWall: (on: boolean) => {
      root.children.forEach((o) => {
        if (o.name === 'wall') o.visible = on
      })
      redraw()
    },
    /** Prévient de la hauteur du mur sous le feutre ; rien si le mur est plat. */
    watchSurface: (f: (mm: number | null) => void) => {
      onSurface = f
    },
    onFrame: (f: (seconds: number) => void) => {
      tick = f
    },
  }
}
