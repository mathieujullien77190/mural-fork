import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { POWER } from './calc/wires.ts'
import { NUTS, nutPocket, SCREWS } from './calc/screws.ts'
import { PULLEY_Z, type NamedPanel } from './calc/wood.ts'
import { loadModules } from '#lib/cad'
import { boardPrint, createDimensions, createHighlight, createRuler, createStudio, driver, marker, motorPrint, nut, pulley, pulleyTurn, quality, screw, sdCard, visibleMeshes, woodMaterials, type Dimension } from '#lib/three'
import { BELT_START, BELT_STRAND, belts, SCREEN_LIFT, screenPrint } from './modules.ts'
import { createWires } from './wires.ts'
import { PARTS, type Part } from './parts.ts'
import { createStage, type Job, type Pose } from './stage.ts'
import { picks, type Step } from './steps.ts'
import { panelGeometry } from './wood.ts'

/** Ce qu'un clic droit cache d'un coup : une planche, une vis, un moteur… */
export interface Unit {
  label: string
  meshes: THREE.Mesh[]
}
export type View = 'iso' | 'top' | 'front' | 'under'
/** Directions dans le repère du robot (y = vers l'extérieur du mur, z = bas du robot). */
const VIEWS: Record<View, [number, number, number]> = { iso: [0.55, 0.85, 0.85], top: [0, 1, 0.001], front: [0, 0.35, 1], under: [0.25, -1, 0.45] }
/** Levée du feutre entre deux traits (mm). */
const PEN_UP = 6
const CENTER = new THREE.Vector3(0, 30, 0)

/** Cotes du robot fermé, d'après son bois, boucles de courroie non comprises. */
const dimensionsOf = (b: THREE.Box3): Dimension[] => {
  type P = Dimension['from']
  const { min, max } = b
  const list: [string, P, P, P][] = [
    ['Largeur', [min.x, 0, max.z], [max.x, 0, max.z], [0, 0, 22]],
    ['Hauteur', [max.x, 0, min.z], [max.x, 0, max.z], [22, 0, 0]],
    ['Épaisseur du bois', [max.x, min.y, min.z], [max.x, max.y, min.z], [14, 0, 0]],
    ['Entre les poulies', [-44.75, max.y, PULLEY_Z], [44.75, max.y, PULLEY_Z], [0, 14, 0]],
  ]
  return list.map(([name, from, to, off]) => ({ label: `${name} : ${Math.hypot(...to.map((v, i) => v - from[i])).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} mm`, from, to, off }))
}

/** Cadrages de la simulation. */
export type SimView = 'wall' | 'robot' | 'nail-left' | 'nail-right' | 'pulley-left' | 'pulley-right' | 'power' | 'outlet' | 'inside'

export interface Hit {
  part: Part
  panel?: NamedPanel
  unit?: Unit
}

export const createScene = (host: HTMLElement, panels: NamedPanel[]) => {
  const { renderer, scene, camera, controls } = createStudio(host, { background: 0xe9e6e0, light: 0.65, near: 5, far: 4000, closest: 60, farthest: 1500 })
  // une seule lumière portée, valable à plat comme au mur : elle vient d'en haut et de devant
  const key = new THREE.DirectionalLight(0xfff1de, 2.6)
  const sun = new THREE.Vector3(170, 420, 330)
  key.position.copy(sun)
  key.castShadow = true
  key.shadow.mapSize.set(quality.shadow, quality.shadow)
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.25
  key.shadow.radius = 5
  Object.assign(key.shadow.camera, { left: -220, right: 220, top: 260, bottom: -220, near: 50, far: 1200 })
  scene.add(key, key.target)

  /** Le robot et son mur : tournés ensemble quand on passe « Sur le mur ». */
  const root = new THREE.Group()
  scene.add(root)
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0xe9e6e0, roughness: 0.95 }))
  wall.rotation.x = -Math.PI / 2
  wall.position.y = -0.05
  wall.receiveShadow = true
  root.add(wall)
  /** Le robot seul : la simulation le promène sur le mur. */
  const body = new THREE.Group()
  root.add(body)

  const groups = new Map<string, THREE.Group>()
  for (const p of PARTS) {
    const g = new THREE.Group()
    g.userData.part = p
    groups.set(p.id, g)
    body.add(g)
  }
  const groupOf = (id: string) => groups.get(id)!
  const units = new Map<string, Unit>()
  /** Range dans l'élément `key` les objets qui n'en ont pas encore. */
  const tag = (key: string, label: string, ...objects: THREE.Object3D[]) => {
    const unit = units.get(key) ?? { label, meshes: [] }
    units.set(key, unit)
    for (const object of objects)
      object.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || o.userData.unit) return
        o.userData.unit = unit
        unit.meshes.push(o)
      })
  }

  // ---- bois : une pièce = un objet, pour la notice et les noms ----
  const wood = woodMaterials()
  const fresh = { face: wood.face.clone(), edge: wood.edge.clone() }
  fresh.face.color.set(0xffc48a)
  fresh.edge.color.set(0xffb070)
  const pieces = panels.map((panel, i) => {
    const part = PARTS.find((p) => (panel.group.startsWith('ecran') ? p.id === 'w-screen' : p.kind === 'wood' && p.from.includes(panel.category))) ?? PARTS.find((p) => p.id === 'w-base')!
    const [face, edge] = panelGeometry(panel, i)
    const node = new THREE.Group()
    node.userData.panel = panel
    const meshes = [new THREE.Mesh(face, wood.face), new THREE.Mesh(edge, wood.edge)] as const
    node.add(...meshes)
    tag(`bois:${i}`, `${panel.name} · ${part.label}`, ...meshes)
    groupOf(part.id).add(node)
    return { panel, node, meshes }
  })

  // ---- modules ----
  const drivers = [driver(-36.2), driver(-3.6)]
  groupOf('drivers').add(...drivers)
  drivers.forEach((d, i) => tag(`pilote:${i}`, `Pilote TMC2209, moteur ${i ? 'droit' : 'gauche'}`, d))
  const pen = marker()
  groupOf('marker').add(pen)
  tag('vis-a-main', 'Vis à main', pen.getObjectByName('vis-a-main')!)
  tag('feutre', 'Feutre', pen)
  const card = sdCard()
  groupOf('board').add(boardPrint(), card)
  tag('sd', 'Carte micro SD', card)
  tag('board', PARTS.find((p) => p.id === 'board')!.label, groupOf('board'))
  groupOf('screen').add(screenPrint())
  tag('screen', PARTS.find((p) => p.id === 'screen')!.label, groupOf('screen'))
  for (const [side, x] of [['gauche', -44.75], ['droit', 44.75]] as const) {
    const m = motorPrint(x)
    groupOf('motors').add(m)
    tag(`moteur-${side}`, `Moteur ${side}`, m)
  }
  const strips = belts()
  groupOf('belts').add(...strips.sides)
  strips.sides.forEach((b, i) => tag(`courroie:${i}`, `Courroie ${i ? 'droite' : 'gauche'}`, b))
  const wires = createWires()
  groupOf('wires').add(wires.group)
  wires.nodes.forEach((n, i) => tag(`fil:${i}`, (n.userData.part as Part).label, n))
  const screws = SCREWS.map((set) => {
    const node = new THREE.Group()
    const back = new THREE.Vector3(...set.dir).negate()
    for (const at of set.at) {
      const s = screw(set.length)
      s.position.set(...at)
      s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), back)
      tag(`vis:${set.id}:${at}`, `Vis M3 × ${set.length} · ${PARTS.find((p) => p.id === set.part)!.label}`, s)
      node.add(s)
    }
    groupOf('screws').add(node)
    return { set, node, back }
  })
  // les écrous suivent la pièce de bois qui les garde
  const nuts: { mesh: THREE.Mesh; host: THREE.Group }[] = []
  for (const { screws: id, level } of NUTS) {
    const set = SCREWS.find((s) => s.id === id)!
    for (const [x, , z] of set.at) {
      const m = nut()
      m.userData.part = { id: 'screws', label: 'Écrou M3', info: 'Prisonnier du bois : son logement l’empêche de tourner. Il vient du coffret de vis.', kind: 'module', lift: 0, from: [] } satisfies Part
      const pocket = nutPocket(panels, x, level, z)
      const host = pieces.find(({ panel }) => panel === pocket?.panel)
      if (!pocket || !host) throw new Error(`écrou sans logement : ${id}`)
      m.position.set(x, level, z)
      m.rotation.y = -pocket.angle
      tag(`ecrou:${id}:${x}:${z}`, `Écrou M3 · ${PARTS.find((p) => p.id === set.part)!.label}`, m)
      nuts.push({ mesh: m, host: host.node })
      host.node.add(m)
    }
  }
  const stage = createStage(panels, wood)
  stage.group.visible = stage.wraps.visible = false
  root.add(stage.group)
  body.add(stage.wraps)
  /** Axes des poulies, pour les faire tourner. */
  const axles = [-1, 1].map((s) => {
    const g = new THREE.Group()
    g.position.set(s * 44.75, 0, PULLEY_Z)
    g.add(pulley())
    groupOf('pulleys').add(g)
    tag(`poulie-${s < 0 ? 'gauche' : 'droit'}`, `Poulie ${s < 0 ? 'gauche' : 'droite'}`, g)
    return g
  })
  /** Hors simulation : creux en face des dents des courroies dessinées par `belts`. */
  const restPulleys = (out = 0) => axles.forEach((a, i) => (a.rotation.y = (i ? -1 : 1) * pulleyTurn(BELT_START, BELT_STRAND + out)))
  restPulleys()
  /** Pignon du servo et ses goujons ; il tourne autour de (27,65 ; 15,5) et sa roue de 10 mm de rayon pousse la crémaillère. */
  const gear = pieces.filter(({ panel }) => panel.group === 'pignon').map(({ node }) => node)
  const GEAR = { x: 27.65, y: 15.5, r: 10 }
  const closed = new THREE.Box3()
  for (const { panel, meshes } of pieces)
    if (panel.category !== 'Accessoires')
      for (const { geometry } of meshes) {
        geometry.computeBoundingBox()
        closed.union(geometry.boundingBox!)
      }
  const sizes = createDimensions(dimensionsOf(closed), 0.35)
  let sized = false
  body.add(sizes)
  const shadows = () =>
    root.traverse((o) => {
      if (o instanceof THREE.Mesh && o !== wall && o.parent !== sizes) {
        o.castShadow = !o.userData.print
        o.receiveShadow = true
      }
    })
  shadows()

  // ---- rendu à la demande ----
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
  composer.addPass(new RenderPass(scene, camera))
  const ao = new GTAOPass(scene, camera, 1, 1)
  ao.updateGtaoMaterial({ radius: 7, distanceExponent: 1.4, thickness: 6, scale: 1.1, samples: 16 })
  composer.addPass(ao)
  composer.addPass(new OutputPass())
  let dirty = true
  const redraw = () => {
    dirty = true
  }
  controls.addEventListener('change', redraw)

  // ---- pièces en orange, et mesure ----
  const highlight = createHighlight()
  let lit: THREE.Mesh[] = []
  /** Pièce de la liste en orange, et lequel de ses endroits on regarde. */
  let seen: { id: string; index: number } | null = null
  const glow = (meshes: THREE.Mesh[]) => {
    lit = meshes
    highlight.set(lit)
    redraw()
  }
  const unlight = () => {
    seen = null
    glow([])
  }
  // elle s'accroche aux coins des pièces visibles ; un élément caché l'est par les calques
  const ruler = createRuler({ host, canvas: renderer.domElement, camera, controls, meshes: () => visibleMeshes(body, (m) => Boolean(m.userData.unit) && m.layers.isEnabled(0)), redraw })
  scene.add(ruler.group)

  // ---- état ----
  let pose = 0 // 0 : à plat, 1 : sur le mur
  let spread = 0
  let view: View = 'iso'
  let steps: Step[] = []
  let current = -1 // étape de la notice, -1 : vue libre
  let opacity = 1
  let sim: Job | null = null
  let simView: SimView = 'wall'
  let followed: THREE.Vector3 | null = null // dernière place du point suivi par la caméra
  const shown = new Map(PARTS.map((p) => [p.id, true]))

  /** Tube, crémaillère et feutre levés de `lift` mm par le pignon (vue libre et simulation). */
  let raised = 0
  const setPen = (lift: number) => {
    if (lift !== raised) ruler.moved()
    raised = lift
    for (const id of ['marker', 'w-pen']) groupOf(id).position.y = PARTS.find((p) => p.id === id)!.lift * spread + lift
    const a = -lift / GEAR.r
    for (const node of gear) {
      node.rotation.z = a
      node.position.x = GEAR.x - GEAR.x * Math.cos(a) + GEAR.y * Math.sin(a)
      node.position.y = GEAR.y - GEAR.x * Math.sin(a) - GEAR.y * Math.cos(a)
    }
  }
  // ---- essais de la vue libre : les moteurs déroulent et reprennent 64 mm de courroie (2 tours), le servo lève et baisse le feutre ----
  const tests = { motors: { on: false, time: 0 }, servo: { on: false, time: 0 } }
  let fed = 0
  const runTests = (seconds: number) => {
    if (sim) return
    for (const t of Object.values(tests)) t.time = t.on && current < 0 ? t.time + seconds : 0
    const out = 32 * (1 - Math.cos((2 * Math.PI * tests.motors.time) / 6))
    if (out !== fed) {
      fed = out
      strips.feed(out)
      ruler.moved()
      restPulleys(out)
      redraw()
    }
    const lift = PEN_UP * Math.max(0, Math.min(1, 0.5 - 0.7 * Math.cos((2 * Math.PI * tests.servo.time) / 3)))
    if (current < 0 && lift !== raised) {
      setPen(lift)
      redraw()
    }
  }
  const place = () => {
    ruler.moved()
    // le bois reprend ici sa matière : l'orange se remet à la fin
    highlight.clear()
    sizes.visible = sized && !sim && current < 0 && spread === 0
    root.rotation.x = (pose * Math.PI) / 2 // au mur : le haut du robot (-z) passe en haut
    root.updateMatrixWorld()
    if (current < 0) {
      for (const p of PARTS) {
        groupOf(p.id).position.y = p.lift * spread
        groupOf(p.id).visible = shown.get(p.id)! && !(sim && (p.id === 'belts' || p.id === 'w-extra' || (simView === 'inside' && (p.id === 'w-cover' || p.id === 'w-screen' || p.id === 'screen')))) // la simulation a ses courroies et ses boucles
      }
      for (const { node, meshes } of pieces) {
        node.visible = true
        node.position.y = 0
        meshes[0].material = wood.face
        meshes[1].material = wood.edge
      }
      setPen(raised)
      for (const { set, node, back } of screws) {
        node.visible = groupOf(set.part).visible
        node.position.copy(back).multiplyScalar(30 * spread)
        node.position.y += groupOf(set.part).position.y
      }
    } else {
      const step = steps[current]
      const before = steps.slice(0, current)
      const isNew = (p: NamedPanel) => step.wood.some((s) => picks(s, p.group))
      const heights = [...new Set(pieces.filter((q) => isNew(q.panel)).map((q) => q.panel.position[1]))].sort((a, b) => a - b)
      const under = step.view === 'under' // on regarde par-dessous : les pièces arrivent de ce côté
      const closing = step.screws.includes('capot-coins') ? 80 * spread : 0 // le capot descend avec son écran
      for (const p of PARTS) {
        const g = groupOf(p.id)
        const now = step.modules.includes(p.id)
        g.position.y = now ? (under ? -30 : 90) * spread : ['w-cover', 'w-screen', 'screen'].includes(p.id) ? closing : 0
        g.visible = (p.kind === 'wood' && !(p.id === 'w-cover' && step.hide.includes('capot'))) || p.id === 'screws' || p.id === 'wires' || ((now || before.some((s) => s.modules.includes(p.id))) && !step.hide.includes(p.id))
      }
      for (const node of gear) node.rotation.z = node.position.x = 0
      for (const { panel, node, meshes } of pieces) {
        const now = isNew(panel)
        node.visible = (now || before.some((s) => s.wood.some((w) => picks(w, panel.group)))) && !step.hide.includes(panel.group.split(':')[0])
        // les pièces de l'étape s'écartent couche par couche
        node.position.y = now && panel.category !== 'Accessoires' ? spread * (under ? -50 : 25 + 9 * heights.indexOf(panel.position[1])) : 0
        meshes[0].material = now ? fresh.face : wood.face
        meshes[1].material = now ? fresh.edge : wood.edge
      }
      for (const { set, node, back } of screws) {
        const now = step.screws.includes(set.id)
        node.visible = (now || before.some((s) => s.screws.includes(set.id))) && !step.hide.includes(set.host)
        node.position.copy(back).multiplyScalar(now ? spread * (set.dir[1] > 0 ? 25 : 60) : 0)
        node.position.y += groupOf(set.part).position.y
      }
    }
    wires.setCoiled(!sim)
    wires.update(groupOf)
    // les rouleaux de courroie et de câble sont loin du robot : la lumière doit les couvrir, sauf en simulation
    const reach = !sim && (wires.coiled() || groupOf('belts').visible) ? 530 : 220
    if (key.shadow.camera.right !== reach) {
      Object.assign(key.shadow.camera, { left: -reach, right: reach, top: Math.max(260, reach), bottom: -reach })
      key.shadow.camera.updateProjectionMatrix()
    }
    highlight.set(lit)
    redraw()
  }
  const target = () => root.localToWorld(CENTER.clone().setY(30 + 70 * spread))
  const local = (x: number, y: number, z: number, parent: THREE.Object3D) => parent.localToWorld(new THREE.Vector3(x, y, z))
  const lookSim = (job: Job) => {
    root.updateMatrixWorld()
    const s = simView.endsWith('left') ? -1 : 1
    const plugs: Partial<Record<SimView, { at: THREE.Vector3; dir: [number, number, number]; distance: number }>> = {
      power: { at: local(POWER[0] + 10, 18, POWER[2], body), dir: [-0.35, 0.7, 1], distance: 260 },
      outlet: { at: local(0.3 * job.nails, 20, job.floor + 110, root), dir: [0.3, 1, 0.4], distance: 520 },
      inside: { at: local(0, 20, 15, body), dir: [0, 1, 0.45], distance: 430 },
    }
    const spot = plugs[simView]
    const near = spot ? spot.at : simView.startsWith('nail') ? local((s * job.nails) / 2 - s * 8, 8, 8, root) : simView.startsWith('pulley') ? local(s * 50, 38, PULLEY_Z, body) : simView === 'robot' ? local(0, 30, 0, body) : null
    const at = near ?? local(0, 0, Math.max(job.floor, job.wall.height - job.wall.top) / 2, root)
    const dir: [number, number, number] = spot ? spot.dir : simView === 'wall' ? [0.1, 1, 0.12] : simView === 'robot' ? [0.3, 1, 0.45] : simView.startsWith('nail') ? [-s * 0.45, 1, 0.75] : [s * 0.25, 1, -0.55]
    const far = Math.max((job.floor + 440) / 2, job.wall.height / 2 + 150, Math.max(job.nails + 260, job.wall.width + 200) / 2 / camera.aspect) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const distance = spot ? spot.distance : simView === 'wall' ? far : simView === 'robot' ? 760 : simView.startsWith('nail') ? 190 : 260
    followed = simView === 'robot' || simView === 'power' || simView === 'inside' || simView.startsWith('pulley') ? body.getWorldPosition(new THREE.Vector3()) : null
    camera.position.copy(at).addScaledVector(new THREE.Vector3(...dir).normalize().transformDirection(root.matrixWorld), distance)
    controls.target.copy(at)
    controls.update()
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
  const meshesOf = (id: string) => {
    const out: THREE.Mesh[] = []
    // les écrous sont rangés avec leur bois, mais vont avec les vis
    const own = (o: THREE.Object3D) => (o.userData.part as Part | undefined)?.id === 'screws'
    groupOf(id).traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData.unit && !(id !== 'screws' && own(o))) out.push(o)
    })
    if (id === 'screws') out.push(...nuts.map((n) => n.mesh))
    return out
  }
  /** Met une pièce en orange et va la voir de près. Encore une fois : l'endroit suivant, si elle est à plusieurs. */
  const visit = (id: string): { index: number; total: number } | null => {
    highlight.clear()
    root.updateMatrixWorld(true)
    const spots: THREE.Box3[] = []
    const meshes = meshesOf(id)
    for (const mesh of meshes) {
      const b = new THREE.Box3().setFromObject(mesh)
      if (b.isEmpty()) continue
      // ce qui se touche presque se regarde ensemble
      for (let i = spots.length - 1; i >= 0; i--) if (spots[i].clone().expandByScalar(4).intersectsBox(b)) b.union(spots.splice(i, 1)[0])
      spots.push(b)
    }
    if (!spots.length) return null
    spots.sort((a, b) => a.min.x - b.min.x || b.max.y - a.max.y)
    const index = seen?.id === id ? (seen.index + 1) % spots.length : 0
    seen = { id, index }
    glow(meshes)
    const c = spots[index].getCenter(new THREE.Vector3())
    const size = THREE.MathUtils.clamp(spots[index].getSize(new THREE.Vector3()).length() * 1.8, 90, 700)
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, camera.aspect)
    const dir = new THREE.Vector3(c.x < 0 ? -0.5 : 0.5, 0.9, 0.7).normalize().transformDirection(root.matrixWorld)
    const at = c.clone().addScaledVector(dir, Math.min(controls.maxDistance, size / 2 / half))
    flight = { from: [controls.target.clone(), camera.position.clone()], to: [c, at], done: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0 }
    redraw()
    return { index, total: spots.length }
  }
  const look = () => {
    land()
    if (sim) return lookSim(sim)
    const dir = new THREE.Vector3(...VIEWS[view]).normalize().transformDirection(root.matrixWorld)
    const at = target()
    camera.position.copy(at).addScaledVector(dir, (430 + 330 * spread) * Math.max(1, 1.15 / camera.aspect))
    controls.target.copy(at)
    controls.update()
    redraw()
  }
  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    const first = !camera.userData.sized
    const ratio = quality.ratio()
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h)
    if (!quality.small) {
      composer.setPixelRatio(ratio)
      composer.setSize(w, h)
    }
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    camera.userData.sized = true
    if (first) look()
    redraw()
  }).observe(host)

  let tick: (seconds: number) => void = () => {}
  let before = 0
  let tween: { from: number; to: number; start: number } | null = null
  renderer.setAnimationLoop((now: number) => {
    if (!host.clientWidth) return // onglet masqué
    if (tween) {
      const k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, Math.max(0, now - tween.start) / 700)
      pose = tween.from + (tween.to - tween.from) * (k * k * (3 - 2 * k))
      if (k === 1) tween = null
      place()
      look()
    }
    // image lente : son temps compte en entier, sinon la lecture prend du retard. Au-delà d'une seconde, l'onglet était caché : on reprend où on en était
    const passed = Math.max(0, now - before) / 1000
    const seconds = passed > 1 ? 0 : passed
    tick(seconds)
    runTests(seconds)
    fly(seconds)
    before = now
    controls.update()
    if (!dirty) return
    dirty = false
    highlight.sync()
    if (sim) stage.setLineScale(host.clientHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(controls.target)))
    // téléphone : sans les effets, trop lourds pour lui
    if (quality.small) renderer.render(scene, camera)
    else composer.render()
  })

  const ray = new THREE.Raycaster()
  const pick = (e: MouseEvent): Hit | null => {
    if (ruler.on()) return null
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    // le lancer de rayon ignore `visible` : on ne lui donne que ce qui se voit ; le bois transparent ne masque pas les modules
    const seen: THREE.Object3D[] = PARTS.filter((p) => p.kind === 'module' && p.id !== 'screws' && p.id !== 'wires' && groupOf(p.id).visible).map((p) => groupOf(p.id))
    if (groupOf('screws').visible) seen.push(...screws.map((s) => s.node).filter((n) => n.visible))
    if (groupOf('wires').visible) seen.push(...wires.nodes.filter((n) => n.visible))
    if (wood.face.opacity === 1) for (const { node } of pieces) if (node.visible && node.parent!.visible) seen.push(node)
    if (wood.face.opacity < 1) seen.push(...nuts.filter(({ host }) => host.visible && host.parent!.visible).map(({ mesh }) => mesh))
    const hit = ray.intersectObjects(seen, true)[0]
    let panel: NamedPanel | undefined
    let unit: Unit | undefined
    for (let o: THREE.Object3D | null = hit?.object ?? null; o; o = o.parent) {
      unit ??= o.userData.unit as Unit | undefined
      if (o.userData.panel) panel = o.userData.panel as NamedPanel
      if (o.userData.part) return { part: o.userData.part as Part, panel, unit }
    }
    return null
  }

  // un clic à côté des pièces, sans tourner la vue, enlève l'orange
  let press = [0, 0]
  renderer.domElement.addEventListener('pointerdown', (e) => {
    press = [e.clientX, e.clientY]
  })
  renderer.domElement.addEventListener('click', (e) => {
    if (!ruler.on() && Math.hypot(e.clientX - press[0], e.clientY - press[1]) <= 4 && !pick(e)) unlight()
  })

  const load = async () => {
    for (const { module, mesh: m } of await loadModules()) {
      const part = PARTS.find((p) => p.from.includes(module))
      if (!part || module.startsWith('poulie-')) continue // poulies redessinées
      if (module === 'ecran') m.position.y += SCREEN_LIFT
      groupOf(part.id).add(m)
      const [, kind, side] = /^(moteur|roulement)-(gauche|droit)$/.exec(module) ?? []
      if (kind) tag(module, `${kind[0].toUpperCase()}${kind.slice(1)} ${side}`, m)
      else tag(part.id, part.label, m)
    }
    shadows()
    redraw()
  }

  place()
  return {
    canvas: renderer.domElement,
    load,
    pick,
    visit,
    /** Met en orange le morceau cliqué, sans bouger la vue. */
    light: (u: Unit) => {
      seen = null
      glow(u.meshes)
    },
    unlight,
    /** Outil de mesure, allumé ou éteint. */
    measure: ruler.use,
    /** Cotes du robot : seulement fermé, en vue libre. */
    showSizes: (on: boolean) => {
      sized = on
      place()
    },
    /** Noms des morceaux d'une pièce. */
    labelsOf: (id: string) => meshesOf(id).map((m) => (m.userData.unit as Unit).label),
    setPose: (wallMounted: boolean) => {
      tween = { from: pose, to: wallMounted ? 1 : 0, start: performance.now() }
    },
    setView: (v: View) => {
      view = v
      look()
    },
    setSpread: (v: number) => {
      const before = target()
      spread = v
      place()
      // la caméra suit le milieu du robot sans changer d'angle
      const move = target().sub(before)
      camera.position.add(move)
      controls.target.add(move)
    },
    setOpacity: (v: number) => {
      opacity = v
      highlight.clear()
      for (const m of [wood.face, wood.edge, fresh.face, fresh.edge]) {
        m.transparent = v < 1
        m.opacity = v
        m.depthWrite = v === 1
        m.needsUpdate = true
      }
      // l'ombrage de contact ignore la transparence : il noircirait les modules derrière le bois
      ao.enabled = v === 1 && !sim
      highlight.set(lit)
      redraw()
    },
    /** Cache ou remontre un seul élément. Par les calques et non par `visible`, que la notice et la simulation règlent déjà. */
    showUnit: (unit: Unit, on: boolean) => {
      for (const m of unit.meshes) m.layers.set(on ? 0 : 1)
      redraw()
    },
    /** Lance ou arrête un essai ; à l'arrêt, tout revient en place. */
    test: (what: 'motors' | 'servo', on: boolean) => {
      tests[what].on = on
    },
    show: (id: string, on: boolean) => {
      shown.set(id, on)
      place()
    },
    /** Montre l'étape `index` de la notice ; -1 : retour à la vue libre. */
    setStep: (all: Step[], index: number) => {
      steps = all
      unlight()
      current = index
      place()
    },
    /** Entre dans la simulation avec un dessin, ou en sort (null). */
    setSim: (job: Job | null) => {
      const entering = !!job && !sim
      unlight()
      sim = job
      stage.group.visible = stage.wraps.visible = !!job
      wall.scale.setScalar(job ? 8 : 1)
      controls.maxDistance = job ? 20000 : 1500
      camera.far = job ? 40000 : 4000
      camera.updateProjectionMatrix()
      ao.enabled = !job && opacity === 1 // trop lent en mouvement
      if (job) {
        tween = null
        pose = 1
        stage.setJob(job)
      } else {
        followed = null
        body.position.set(0, 0, 0)
        body.rotation.set(0, 0, 0)
        restPulleys()
        key.position.copy(sun)
        key.target.position.set(0, 0, 0)
      }
      place()
      if (job && !entering && simView === 'wall') look()
    },
    moveSim: (p: Pose) => {
      if (!sim) return
      // une courroie qui sort fait tourner sa poulie
      stage.update(p, body).forEach((turn, i) => (axles[i].rotation.y = turn))
      setPen(p.down ? 0 : PEN_UP)
      root.updateMatrixWorld()
      const now = body.getWorldPosition(new THREE.Vector3())
      key.position.copy(now).add(sun)
      key.target.position.copy(now)
      if (followed) {
        const move = now.clone().sub(followed)
        camera.position.add(move)
        controls.target.add(move)
        followed = now
      }
      redraw()
    },
    aim: (v: SimView) => {
      simView = v
      stage.showWiring(v === 'inside')
      place()
      look()
    },
    showReach: (on: boolean) => {
      stage.showReach(on)
      redraw()
    },
    showBadges: (on: boolean) => {
      stage.showBadges(on)
      redraw()
    },
    onFrame: (f: (seconds: number) => void) => {
      tick = f
    },
  }
}
