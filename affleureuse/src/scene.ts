import { SHOWN_AT } from './zero.ts'
import * as THREE from 'three'
import { takeFrom, type CadMesh } from '#lib/cad'
import { createDimensions, createHighlight, createRuler, createStudio, quality, visibleMeshes } from '#lib/three'
import { SCREEN } from './calc/layout.ts'
import { REST } from './calc/moves.ts'
import { dimensionsOf } from './dimensions.ts'
import { createMachine, type Part, type Stage, type Unit } from './machine.ts'
import { createPhone } from './phone.ts'


/** Vue 3D de la table. */
export const createScene = (host: HTMLElement, modules: CadMesh[]) => {
  const { renderer, scene, camera, controls } = createStudio(host, { background: 0xdcd8d0, light: 0.7, near: 20, far: 9000, closest: 60, farthest: 3500, holes: true })
  const sun = new THREE.DirectionalLight(0xfff1de, 2.2)
  sun.position.set(500, 900, 700)
  sun.castShadow = true
  sun.shadow.mapSize.set(quality.shadow, quality.shadow)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.8
  Object.assign(sun.shadow.camera, { left: -650, right: 650, top: 650, bottom: -650, near: 100, far: 2400 })
  scene.add(sun)
  const machine = createMachine(takeFrom(modules))
  // pas d'établi dessiné : on regarde aussi par-dessous
  scene.add(machine.group)

  /** Butée : le téléphone la suit. */
  let dirty = true
  const redraw = () => {
    dirty = true
  }
  controls.addEventListener('change', redraw)
  const highlight = createHighlight()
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
  const home = () => look(new THREE.Vector3(0, -130, -60), 860, new THREE.Vector3(0.7, 0.55, 1), false)
  /** Met une pièce en orange et va la voir ; encore une fois : l'endroit suivant. */
  const visit = (id: string): { index: number; total: number } | null => {
    const spots = machine.locate(id)
    if (!spots.length) return null
    const index = seen?.id === id ? (seen.index + 1) % spots.length : 0
    seen = { id, index }
    highlight.set(machine.meshesOf(id))
    const c = spots[index].getCenter(new THREE.Vector3())
    // la carte et ses câbles se voient de derrière ; le reste de devant, du côté de la pièce
    const behind = ['carte', 'boite', 'cables'].includes(id)
    look(c, THREE.MathUtils.clamp(spots[index].getSize(new THREE.Vector3()).length() * 1.4, 120, 1100), new THREE.Vector3(c.x < -60 ? -0.7 : 0.7, 0.35, behind ? -1 : 1))
    return { index, total: spots.length }
  }
  /** Met en orange le morceau cliqué, sans bouger la vue. L'écran du téléphone garde sa matière : c'est elle qui laisse voir l'application. */
  const light = (u: Unit) => {
    seen = null
    highlight.set(visibleMeshes(machine.group, (m) => (m.userData.unit as Unit | undefined)?.key === u.key && m !== machine.screen))
    redraw()
  }
  // mesure : elle s'accroche aux coins des pièces visibles
  const ruler = createRuler({ host, canvas: renderer.domElement, camera, controls, meshes: () => visibleMeshes(machine.group, (m) => Boolean(m.userData.part)), redraw })
  scene.add(ruler.group)
  let press = [0, 0]
  renderer.domElement.addEventListener('pointerdown', (e) => {
    press = [e.clientX, e.clientY]
  })
  renderer.domElement.addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 4 || ruler.on() || pick(e)) return
    unlight()
  })

  const [hiddenParts, hiddenUnits] = [new Set<string>(), new Set<string>()]
  const toggle = (set: Set<string>, key: string, on: boolean) => {
    if (on) set.delete(key)
    else set.add(key)
    machine.hide(hiddenParts, hiddenUnits)
    redraw()
  }
  const ray = new THREE.Raycaster()
  const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent))
  const hitAt = (e: MouseEvent) => {
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    return ray.intersectObject(machine.group, true).find((h) => h.object.userData.part && shown(h.object))
  }
  const pick = (e: MouseEvent): { part: Part; unit: Unit } | null => {
    if (ruler.on()) return null
    const hit = hitAt(e)
    return hit ? { part: hit.object.userData.part as Part, unit: hit.object.userData.unit as Unit } : null
  }

  const pose = (height: number, distance: number) => {
    machine.move(height, distance)
    ruler.moved()
    redraw()
  }
  const phone = createPhone(host, renderer.domElement, machine.screen, SCREEN, (e) => {
    if (ruler.on()) return null
    const hit = hitAt(e)
    return hit?.object === machine.screen ? (hit.uv ?? null) : null
  })
  const ticks: ((seconds: number) => void)[] = []

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setPixelRatio(quality.ratio())
    renderer.setSize(w, h)
    phone.resize(w, h)
    const first = camera.aspect === 1
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (first) home()
    redraw()
  }
  new ResizeObserver(resize).observe(host)
  let last = performance.now()
  renderer.setAnimationLoop((t: number) => {
    const seconds = Math.min(0.1, Math.max(0, t - last) / 1000)
    last = t
    if (!host.clientWidth) return
    for (const tick of ticks) tick(seconds)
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
    highlight.sync()
    renderer.render(scene, camera)
    phone.render(camera)
  })
  pose(REST.height, REST.fence)
  const sizes = createDimensions(dimensionsOf(machine.bounds()))
  sizes.visible = false
  scene.add(sizes)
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
    pose,
    /** Réglages faits à la main : protecteur, cales de côté, pieds. */
    adjust: (id: 'protecteur' | 'presseurs' | 'pieds', mm: number) => {
      if (id === 'pieds') machine.stand(mm)
      else machine.slide(id, mm)
      ruler.moved()
      redraw()
    },
    /** Butée bloquée par ses molettes, ou libre. */
    lock: (held: boolean) => {
      machine.lock(held)
      redraw()
    },
    /** Fraise en route ou arrêtée. */
    whirl: (on: boolean) => {
      machine.whirl(on)
      redraw()
    },
    spin: (angle: number) => {
      machine.spin(angle)
      redraw()
    },
    onFrame: (tick: (seconds: number) => void) => {
      ticks.push(tick)
    },
    /** Cotes d'encombrement ; recule pour les voir toutes. */
    showSizes: (on: boolean) => {
      sizes.visible = on
      if (on) look(new THREE.Vector3(0, -130, -60), 1150, new THREE.Vector3(0.7, 0.55, 1))
      redraw()
    },
    /** Téléphone : allumé avec l'application, ou écran noir. */
    power: (on: Parameters<typeof phone.power>[0]) => {
      phone.power(on)
      redraw()
    },
    /** Ce que la carte simulée répond à l'application. */
    say: phone.say,
    /** Mise à zéro : tige, pinces et fils de l'étape ; null : tout est rangé. */
    zeroing: (stage: Stage | null) => {
      machine.show(stage)
      redraw()
    },
    /** Protecteur baissé, plaque sur la table, et pince sur la fraise ; plateau et bandeau cachés, pour voir les deux. */
    showZero: (on: boolean) => {
      machine.zero(on)
      pose(0, on ? SHOWN_AT : REST.fence)
      if (on) look(new THREE.Vector3(-60, -30, 50), 330, new THREE.Vector3(-0.45, 0.3, 1))
    },
    showPart: (id: string, on: boolean) => toggle(hiddenParts, id, on),
    showUnit: (u: Unit, on: boolean) => toggle(hiddenUnits, u.key, on),
  }
}
