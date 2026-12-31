import * as THREE from 'three'
import { takeFrom, type CadMesh } from '#lib/cad'
import { createDimensions, createHighlight, createRuler, createStudio, quality, type Dimension } from '#lib/three'
import { nb } from '#lib/ui'
import { layout, SAW, type Layout, type P3, type Settings } from './calc/layout.ts'
import { cutRange, LIFTED, START_CUT } from './calc/fence.ts'
import { traits } from './calc/templates.ts'
import { LEVEL, type Heights } from './calc/levels.ts'
import { SLED, SLED_CLEAR } from './calc/sled.ts'
import { bladeUp, poseAt, pressAt, type Job } from './calc/work.ts'
import { createWork, type Work } from './work.ts'
import { createMachine, type Part, type Unit } from './machine.ts'

const cm = (mm: number) => `${nb(mm / 10, Number.isInteger(mm / 10) ? 0 : 1)} cm`

const dimensionsOf = (l: Layout): Dimension[] => {
  const front = SAW.depth / 2
  const one = (name: string, from: P3, to: P3, off: P3): Dimension => ({ label: `${name} : ${cm(Math.hypot(...to.map((v, i) => v - from[i])))}`, from, to, off })
  return [
    one('Largeur', [l.left, 0, l.end], [l.right, 0, l.end], [0, 0, -120]),
    one('Rallonge, longueur', [l.right - l.settings.right, 0, front], [l.right, 0, front], [0, 0, 130]),
    one('Rallonge, largeur', [l.right, 0, front], [l.right, 0, -front], [120, 0, 0]),
    one('Scie', [l.left, 0, front], [-l.left, 0, front], [0, 0, 130]),
    one('Sortie', [l.right, 0, l.back], [l.right, 0, l.end], [120, 0, 0]),
    one('Profondeur', [l.right, 0, front], [l.right, 0, l.end], [320, 0, 0]),
    one('Hauteur', [l.left, l.floor, front], [l.left, 0, front], [-120, 0, 0]),
  ]
}

/** Du bout de chaque chevron au trait où se pose le gabarit. */
const marksOf = (l: Layout): Dimension[] => traits(l).map(({ piece, edge, from, to, off }) => ({ label: `${piece.mark} : ${nb(edge)} mm`, from, to, off }))

/** Vue 3D de la table ; se refait quand les tailles changent. */
export const createScene = (host: HTMLElement, start: Settings, modules: CadMesh[]) => {
  const take = takeFrom(modules)
  const { renderer, scene, camera, controls } = createStudio(host, { background: 0xdcd8d0, light: 0.7, near: 40, far: 20000, closest: 120, farthest: 9000 })
  const sun = new THREE.DirectionalLight(0xfff1de, 2.2)
  sun.position.set(900, 2200, 1500)
  sun.target.position.set(300, -400, -400)
  sun.castShadow = true
  sun.shadow.mapSize.set(quality.shadow, quality.shadow)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 1.5
  Object.assign(sun.shadow.camera, { left: -1500, right: 1500, top: 1500, bottom: -1500, near: 200, far: 5500 })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.95 }))
  ground.receiveShadow = true
  scene.add(sun, sun.target, ground)

  let dirty = true
  const redraw = () => {
    dirty = true
  }
  controls.addEventListener('change', redraw)

  let plan = layout(start)
  let machine = createMachine(plan, take)
  let sizes = createDimensions(dimensionsOf(plan))
  let measures = createDimensions(marksOf(plan))
  const [parts, units] = [new Set<string>(), new Set<string>()]
  const work = createWork()
  const [state, highlight] = [{ sizes: false, measures: false, cut: START_CUT, heights: LEVEL, work: null as Work | null }, createHighlight()]
  const show = () => {
    // le guide et le traîneau ne servent jamais ensemble
    const w = state.work
    const off = new Set(parts)
    if (w) for (const id of [...LIFTED, 'traineau', 'lame']) off.delete(id)
    if (w?.job.kind === 'traineau') for (const id of LIFTED) off.add(id)
    else if (w || (state.cut < SLED_CLEAR && !parts.has('guide'))) off.add('traineau')
    machine.hide(off, units)
    machine.raise(w ? bladeUp(w.job) : SAW.blade.up)
    machine.push(w?.job.kind === 'traineau' ? poseAt(w.job, w.cut, w.time).lead + w.job.long : SLED.rest, w?.job.kind === 'traineau' ? pressAt(w.job, w.time) : undefined)
    work.show(plan, w, state.heights.pieds + state.heights.scie)
    machine.slide(state.cut)
    machine.level(state.heights)
    sizes.visible = state.sizes
    measures.visible = state.measures
    ground.position.y = plan.floor - 0.5
    ruler.moved()
    redraw()
  }
  // mesure : elle s'accroche aux coins des pièces visibles
  const ruler = createRuler({ host, canvas: renderer.domElement, camera, controls, meshes: () => machine.meshes.filter((m) => m.visible), redraw })
  scene.add(machine.group, sizes, measures, work.group, ruler.group)
  show()

  let seen: { id: string; index: number } | null = null
  const unlight = () => {
    seen = null
    highlight.clear()
    redraw()
  }
  let flight: { from: THREE.Vector3[]; to: THREE.Vector3[]; done: number } | null = null
  const land = () => {
    flight = null
  }
  controls.addEventListener('start', land)
  host.addEventListener('wheel', land, { capture: true, passive: true })
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const look = (target: THREE.Vector3, size: number, dir: THREE.Vector3, smooth = true) => {
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, camera.aspect)
    const to = [target, target.clone().addScaledVector(dir.normalize(), size / 2 / half)]
    if (smooth && !still) flight = { from: [controls.target.clone(), camera.position.clone()], to, done: 0 }
    else {
      land()
      controls.target.copy(to[0])
      camera.position.copy(to[1])
      controls.update()
    }
    redraw()
  }
  /** Vue de départ : toute la table. */
  const home = () => {
    const middle = new THREE.Vector3((plan.left + plan.right) / 2, plan.floor / 2, (plan.end + SAW.depth / 2) / 2)
    look(middle, Math.hypot(plan.right - plan.left, SAW.depth / 2 - plan.end) * 0.95, new THREE.Vector3(0.6, 0.55, 1), false)
  }
  /** Met une pièce en orange et va la voir ; encore une fois : la suivante. */
  const visit = (id: string): { index: number; total: number } | null => {
    const spots = machine.locate(id)
    if (!spots.length) return null
    const index = seen?.id === id ? (seen.index + 1) % spots.length : 0
    seen = { id, index }
    highlight.set(machine.meshesOf(id))
    const c = spots[index].getCenter(new THREE.Vector3())
    const under = c.y < -20
    look(c, THREE.MathUtils.clamp(spots[index].getSize(new THREE.Vector3()).length() * 1.5, 260, 2300), new THREE.Vector3(c.x < 0 ? -0.6 : 0.6, under ? 0.05 : 0.6, c.z < -700 ? -1 : 1))
    return { index, total: spots.length }
  }
  /** Met en orange le morceau cliqué, sans bouger la vue. */
  const light = (u: Unit) => {
    seen = null
    highlight.set(machine.meshes.filter((m) => (m.userData.unit as Unit).key === u.key))
    redraw()
  }
  let press = [0, 0]
  renderer.domElement.addEventListener('pointerdown', (e) => {
    press = [e.clientX, e.clientY]
  })
  renderer.domElement.addEventListener('click', (e) => {
    if (!ruler.on() && Math.hypot(e.clientX - press[0], e.clientY - press[1]) <= 4 && !pick(e)) unlight()
  })

  const ray = new THREE.Raycaster()
  const pick = (e: MouseEvent): { part: Part; unit: Unit } | null => {
    if (ruler.on()) return null
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    const hit = ray.intersectObjects(machine.meshes.filter((m) => m.visible), false)[0]
    return hit ? { part: hit.object.userData.part as Part, unit: hit.object.userData.unit as Unit } : null
  }

  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setPixelRatio(quality.ratio())
    renderer.setSize(w, h)
    const first = !camera.userData.sized
    camera.userData.sized = true
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (first) home()
    redraw()
  }).observe(host)
  let last = performance.now()
  let frame: ((seconds: number) => void) | null = null
  renderer.setAnimationLoop((t: number) => {
    const seconds = Math.min(0.1, Math.max(0, t - last) / 1000)
    last = t
    if (!host.clientWidth) return
    frame?.(seconds)
    if (flight) {
      flight.done = Math.min(1, flight.done + seconds / 0.7)
      const k = THREE.MathUtils.smoothstep(flight.done, 0, 1)
      controls.target.lerpVectors(flight.from[0], flight.to[0], k)
      camera.position.lerpVectors(flight.from[1], flight.to[1], k)
      if (flight.done === 1) land()
      redraw()
    }
    controls.update()
    if (!dirty) return
    dirty = false
    renderer.render(scene, camera)
  })
  const toggle = (set: Set<string>, key: string, on: boolean) => {
    if (on) set.delete(key)
    else set.add(key)
    show()
  }
  return {
    canvas: renderer.domElement,
    visit,
    pick,
    light,
    unlight,
    /** Outil de mesure, allumé ou éteint. */
    measure: ruler.use,
    /** Noms des morceaux d'une pièce. */
    labelsOf: (id: string) => machine.meshesOf(id).map((m) => (m.userData.unit as Unit).label),
    rebuild: (s: Settings) => {
      unlight()
      scene.remove(machine.group, sizes, measures)
      machine.dispose()
      for (const g of [sizes, measures])
        g.traverse((o) => {
          if (o instanceof THREE.Mesh) o.geometry.dispose()
          if (o instanceof THREE.Sprite) {
            o.material.map?.dispose()
            o.material.dispose()
          }
        })
      plan = layout(s)
      machine = createMachine(plan, take)
      sizes = createDimensions(dimensionsOf(plan))
      measures = createDimensions(marksOf(plan))
      scene.add(machine.group, sizes, measures)
      show()
    },
    showSizes: (on: boolean) => {
      state.sizes = on
      show()
    },
    showMeasures: (on: boolean) => {
      state.measures = on
      show()
    },
    /** Largeur de coupe : le guide y va. Rend la largeur permise la plus proche. */
    slide: (cut: number) => {
      const { min, max } = cutRange(plan)
      state.cut = THREE.MathUtils.clamp(cut, min, max)
      show()
      return { cut: state.cut, min, max }
    },
    /** Coupe en cours dans la simulation ; `null` : rien. */
    work: (w: Work | null) => {
      state.work = w
      show()
    },
    /** Recule assez pour voir tout le passage du bois. */
    aimWork: (j: Job) => {
      const guided = j.kind === 'guide'
      look(new THREE.Vector3(guided ? 100 : -30, guided ? -250 : -60, guided ? -100 : 0), guided ? j.long * 1.55 : 1300, new THREE.Vector3(-0.75, 0.6, 1))
    },
    plan: () => plan,
    /** Monte ou descend la scie, les panneaux et les pieds. */
    level: (heights: Heights) => {
      state.heights = heights
      show()
    },
    onFrame: (run: (seconds: number) => void) => {
      frame = run
    },
    showPart: (id: string, on: boolean) => toggle(parts, id, on),
    showUnit: (u: Unit, on: boolean) => toggle(units, u.key, on),
  }
}
