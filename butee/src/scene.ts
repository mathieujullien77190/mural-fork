import * as THREE from 'three'
import type { TakeModule } from '#lib/cad'
import { createHighlight, createLiveScreen, createRuler, createStudio, quality } from '#lib/three'
import type { Board } from './board.ts'
import { createSite, type Part, type Unit } from './site.ts'
import { REST, type StopPlace } from './sizes.ts'

const FLOOR = -890

/** Visible, lui et ce qui le porte : l'outil enlevé ne se clique pas. */
const seen = (o: THREE.Object3D): boolean => o.visible && (!o.parent || seen(o.parent))

export const createScene = (host: HTMLElement, take: TakeModule, board: Board, page: string) => {
  const { renderer, scene, camera, controls } = createStudio(host, { background: 0xdcd8d0, light: 0.7, near: 20, far: 20000, closest: 100, farthest: 9000, holes: true })
  const sun = new THREE.DirectionalLight(0xfff1de, 2.2)
  sun.position.set(-300, 2400, 1600)
  sun.target.position.set(-1000, 0, -300)
  sun.castShadow = true
  sun.shadow.mapSize.set(quality.shadow, quality.shadow)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 1.5
  Object.assign(sun.shadow.camera, { left: -2300, right: 2300, top: 1500, bottom: -1500, near: 200, far: 5500 })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.95 }))
  ground.position.set(-1000, FLOOR, 0)
  const machine = createSite(take)
  scene.add(sun, sun.target, ground, machine.group)

  let dirty = true
  const redraw = () => { dirty = true }
  controls.addEventListener('change', redraw)
  const [parts, units] = [new Set<string>(), new Set<string>()]
  const highlight = createHighlight()
  const show = () => {
    for (const m of machine.meshes) {
      const { part, unit } = m.userData as { part: Part; unit: Unit }
      m.visible = !parts.has(part.id) && !units.has(unit.key)
    }
    ruler.moved()
    redraw()
  }
  const ruler = createRuler({ host, canvas: renderer.domElement, camera, controls, meshes: () => machine.meshes.filter(seen), redraw })
  scene.add(ruler.group)

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  // ---- mouvements : le bras suit la carte ; l'outil change de place comme en vrai
  const settle = () => {
    machine.pose(board.place(), board.arm())
    show()
  }
  interface Move { long: number; go: (k: number) => void }
  let moves: Move[] = []
  let done = 0
  /** Sorti de la table, devant elle : tout le bras est dehors. */
  const OUT = 400
  const put = (s: StopPlace | null): boolean => {
    const was = board.place()
    // enlevé de la carte dès qu'il bouge, connu d'elle une fois posé
    if (moves.length || !board.put(null)) return false
    const land = () => {
      board.put(s)
      machine.unlock(0)
      machine.lift(0)
      machine.tool.position.set(s?.x ?? was?.x ?? 0, 0, 0)
      settle()
    }
    if (still) return land(), true
    const x = { from: was?.x ?? s?.x ?? 0, to: s?.x ?? was?.x ?? 0 }
    const { lerp } = THREE.MathUtils
    if (was) moves.push(
      { long: 0.5, go: machine.lift },
      { long: 0.9, go: machine.unlock },
      { long: 0.9, go: (k) => { machine.tool.position.z = OUT * k } },
    )
    else {
      // il arrive de devant ; la vue va l'attendre à sa place
      const by = (s?.x ?? 0) - machine.tool.position.x
      controls.target.x += by
      camera.position.x += by
      machine.pose(s, board.arm())
      machine.lift(1)
      machine.unlock(1)
      machine.tool.position.z = OUT
      show()
    }
    if (was && s) moves.push({ long: THREE.MathUtils.clamp(Math.abs(x.to - x.from) / 700, 0.5, 1.8), go: (k) => {
      const next = lerp(x.from, x.to, k)
      // la vue l'accompagne
      const by = next - machine.tool.position.x
      controls.target.x += by
      camera.position.x += by
      machine.tool.position.x = next
    } })
    if (s) moves.push(
      { long: 0.9, go: (k) => { machine.tool.position.z = OUT * (1 - k) } },
      { long: 0.9, go: (k) => machine.unlock(1 - k) },
      { long: 0.5, go: (k) => {
        if (!board.place()) land()
        machine.lift(1 - k)
      } },
    )
    else moves.push({ long: 0.01, go: land })
    done = 0
    redraw()
    return true
  }
  /** Vue éclatée : 0 monté, 1 écarté. */
  let [apart, goal] = [0, 0]
  let inked = ''
  const step = (seconds: number) => {
    const [spot, right] = [board.place(), board.right()]
    if (inked !== `${spot?.id} ${right}`) {
      inked = `${spot?.id} ${right}`
      machine.ink(spot, right)
      redraw()
    }
    if (apart !== goal) {
      apart = still ? goal : THREE.MathUtils.clamp(apart + Math.sign(goal - apart) * seconds / 0.9, Math.min(apart, goal), Math.max(apart, goal))
      machine.explode(THREE.MathUtils.smoothstep(apart, 0, 1))
      redraw()
    }
    if (moves.length) {
      done = Math.min(1, done + seconds / moves[0].long)
      moves[0].go(THREE.MathUtils.smootherstep(done, 0, 1))
      if (done === 1) {
        moves.shift()
        done = 0
      }
      redraw()
    } else if (board.tick(seconds) !== null) settle()
  }

  // ---- vue
  let flight: { from: THREE.Vector3[]; to: THREE.Vector3[]; done: number } | null = null
  const land = () => { flight = null }
  controls.addEventListener('start', land)
  host.addEventListener('wheel', land, { capture: true, passive: true })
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
  const whole = (smooth = true) => look(new THREE.Vector3(-950, 0, -250), 3100, new THREE.Vector3(0.25, 0.75, 1), smooth)
  const at = () => board.place()?.x ?? machine.tool.position.x
  const close = (smooth = true) => look(new THREE.Vector3(at() + 35, -20, -60), 720, new THREE.Vector3(0.35, 0.6, 1), smooth)
  /** L'écran du téléphone, lisible, et le bras autour. */
  const phone = (smooth = true) => look(new THREE.Vector3(at() + 25, -18, 70), 270, new THREE.Vector3(0.12, 0.42, 1), smooth)
  /** De devant, du côté de la molette ; de derrière et dessous, tables cachées, on voit les tourillons. */
  const fixing = () => look(new THREE.Vector3(at() - 130, -40, 10), 420, new THREE.Vector3(-0.45, 0.35, 1))
  const unlight = () => {
    highlight.clear()
    redraw()
  }
  const meshesOf = (id: string) => machine.meshes.filter((m) => (m.userData.part as Part).id === id)
  const visit = (id: string) => {
    highlight.set(meshesOf(id))
    const b = meshesOf(id).reduce((a, m) => a.union(new THREE.Box3().setFromObject(m)), new THREE.Box3())
    look(b.getCenter(new THREE.Vector3()), THREE.MathUtils.clamp(b.getSize(new THREE.Vector3()).length() * 1.4, 300, 3300), new THREE.Vector3(0.35, 0.8, 1))
  }
  const light = (key: string) => {
    highlight.set(machine.meshes.filter((m) => (m.userData.unit as Unit).key === key))
    redraw()
  }
  const ray = new THREE.Raycaster()
  const hitAt = (e: MouseEvent) => {
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    return ray.intersectObjects(machine.meshes.filter(seen), false)[0]
  }
  let lit = false
  const pick = (e: MouseEvent): { part: Part; unit: Unit } | null => {
    if (ruler.on()) return null
    const hit = hitAt(e)
    // allumé, l'écran est une page, pas une pièce
    if (lit && hit?.object === machine.screen) return null
    return hit ? { part: hit.object.userData.part as Part, unit: hit.object.userData.unit as Unit } : null
  }
  const app = createLiveScreen(host, renderer.domElement, machine.screen, { width: REST.screen[0], height: REST.screen[1], high: 600, title: 'Page de la carte, sur le téléphone', load: (frame) => { frame.srcdoc = page }, over: (e) => {
    const hit = ruler.on() ? undefined : hitAt(e)
    return hit?.object === machine.screen ? (hit.uv ?? null) : null
  } })
  let press = [0, 0]
  renderer.domElement.addEventListener('pointerdown', (e) => { press = [e.clientX, e.clientY] })
  renderer.domElement.addEventListener('click', (e) => {
    if (!ruler.on() && Math.hypot(e.clientX - press[0], e.clientY - press[1]) <= 4 && !pick(e)) unlight()
  })

  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setPixelRatio(quality.ratio())
    renderer.setSize(w, h)
    app.resize(w, h)
    const first = !camera.userData.sized
    camera.userData.sized = true
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (first) (lit ? phone : close)(false)
    redraw()
  }).observe(host)
  let last = performance.now()
  renderer.setAnimationLoop((t: number) => {
    const seconds = Math.min(0.1, Math.max(0, t - last) / 1000)
    last = t
    if (!host.clientWidth) return
    step(seconds)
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
    app.render(camera)
  })
  const toggle = (set: Set<string>, key: string, on: boolean) => {
    if (on) set.delete(key)
    else set.add(key)
    show()
  }
  settle()
  return {
    canvas: renderer.domElement,
    /** Téléphone : allumé, avec la page de la carte, ou écran noir. */
    power: (on: boolean) => {
      if (on === lit) return
      lit = on
      app.power(on)
      if (camera.userData.sized) (on ? phone : close)()
      redraw()
    },
    put, whole, close, phone, fixing, visit, light, unlight, pick,
    explode: (on: boolean) => { ruler.moved(); goal = on ? 1 : 0; redraw() },
    measure: ruler.use,
    labelsOf: (id: string) => meshesOf(id).map((m) => (m.userData.unit as Unit).label),
    unitsOf: (id: string) => meshesOf(id).map((m) => m.userData.unit as Unit),
    showPart: (id: string, on: boolean) => toggle(parts, id, on),
    showUnit: (unit: Unit, on: boolean) => toggle(units, unit.key, on),
  }
}
