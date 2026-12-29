import { SHOWN_AT } from './zero.ts'
import * as THREE from 'three'
import { takeFrom, type CadMesh } from '#lib/cad'
import { createDimensions, createHighlight, createStudio, quality } from '#lib/three'
import { type Live, START } from './app/helpers/state.ts'
import type { Guide } from './app/helpers/guide.ts'
import { createPhone, type Steer } from './app/phone.tsx'
import type { Act } from './app/types.ts'
import { SCREEN } from './calc/layout.ts'
import { REST } from './calc/moves.ts'
import { PHONE_AT } from './calc/plates.ts'
import { dimensionsOf } from './dimensions.ts'
import type { Look } from './stage.ts'
import { createMachine, type Part, type Stage, type Unit } from './machine.ts'

export type View = 'tout' | 'fraise' | 'dessous' | 'cote' | 'arriere' | 'telephone'
const VIEWS: Record<View, { target: [number, number, number]; size: number; from: [number, number, number] }> = {
  tout: { target: [0, -130, -60], size: 860, from: [0.7, 0.55, 1] },
  fraise: { target: [0, 15, -20], size: 260, from: [0.5, 0.6, 1] },
  dessous: { target: [0, -170, -60], size: 420, from: [0.35, 0.05, 1] },
  cote: { target: [295, -90, -120], size: 420, from: [1, 0.25, 0.35] },
  arriere: { target: [0, -180, -350], size: 760, from: [-0.5, 0.2, -1] },
  telephone: { target: [0, PHONE_AT.y + 16, PHONE_AT.z - REST.fence], size: 175, from: [0, 1, 0.45] },
}

/** Mise à zéro : une vue par endroit. */
const LOOKS: Record<Look, { target: [number, number, number]; size: number; from: [number, number, number] }> = {
  prise: VIEWS.arriere,
  table: { target: [0, 10, -30], size: 420, from: [-0.6, 0.55, 1] },
  plaque: { target: [0, 10, 10], size: 240, from: [-0.75, 0.35, 1] },
  dessous: { target: [-30, -20, 30], size: 270, from: [-0.45, 0.2, 1] },
}

/** Vue 3D de la table. */
export const createScene = (host: HTMLElement, modules: CadMesh[]) => {
  const { renderer, scene, camera, controls } = createStudio(host, { background: 0xdcd8d0, light: 0.7, near: 20, far: 9000, closest: 60, farthest: 3500 })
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

  // ---- application du téléphone : la vraie, copiée en image sur son écran. Allumée dans la page Simulation seulement ----
  let onPhone: (act: Act, live: Live) => void = () => {}
  let steer: Steer | null = null
  let guide: Guide | null = null
  const phone = createPhone(SCREEN.width / SCREEN.height, quality.small ? 0.8 : 1.3, (act) => onPhone(act, live), {
    onChoose: (kind) => steer?.onChoose(kind),
    onNext: () => steer?.onNext(),
    onStop: () => steer?.onStop(),
    onClose: () => steer?.onClose(),
  }, () => {
    glass.needsUpdate = true
    redraw()
  })
  const glass = new THREE.CanvasTexture(phone.paper)
  glass.colorSpace = THREE.SRGBColorSpace
  glass.anisotropy = renderer.capabilities.getMaxAnisotropy()
  let live: Live = { ...START, link: 'direct', mode: 'Idle', known: true }
  const tell = (next: Partial<Live>) => {
    live = { ...live, ...next }
    if (lit) phone.set(live, guide)
  }
  const [off, app] = [machine.screen.material, new THREE.MeshBasicMaterial({ map: glass, toneMapped: false })]
  let lit = false
  const power = (on: boolean) => {
    lit = on
    machine.screen.material = on ? app : off
    if (on) phone.set(live, guide)
    redraw()
  }

  let dirty = true
  const redraw = () => {
    dirty = true
  }
  controls.addEventListener('change', redraw)
  const highlight = createHighlight()
  let seen: { id: string; index: number } | null = null
  const unlight = () => {
    if (!seen) return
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
  const aim = (v: View, smooth = true) => {
    unlight()
    const { target, size, from } = VIEWS[v]
    const middle = new THREE.Vector3(...target)
    // le téléphone suit la butée
    if (v === 'telephone') middle.z = PHONE_AT.z - live.fence - live.shift
    look(middle, size, new THREE.Vector3(...from), smooth)
  }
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
  let press = [0, 0]
  renderer.domElement.addEventListener('pointerdown', (e) => {
    press = [e.clientX, e.clientY]
  })
  renderer.domElement.addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 4) return
    unlight()
    if (!lit) return
    // les boutons de l'application marchent aussi sur le téléphone dessiné
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    const hit = ray.intersectObject(machine.group, true).find((h) => h.object.userData.part && shown(h.object))
    if (hit?.object !== machine.screen || !hit.uv) return
    phone.press(hit.uv.x, 1 - hit.uv.y)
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
  const pick = (e: MouseEvent): { part: Part; unit: Unit } | null => {
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    const hit = ray.intersectObject(machine.group, true).find((h) => h.object.userData.part && shown(h.object))
    return hit ? { part: hit.object.userData.part as Part, unit: hit.object.userData.unit as Unit } : null
  }

  const pose = (height: number, fence: number) => {
    machine.move(height, fence)
    tell({ tip: height, carriage: height, fence: fence - live.shift })
    redraw()
  }
  const ticks: ((seconds: number) => void)[] = []

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setPixelRatio(quality.ratio())
    renderer.setSize(w, h)
    const first = camera.aspect === 1
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (first) aim('tout', false)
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
  })
  pose(REST.height, REST.fence)
  const sizes = createDimensions(dimensionsOf(machine.bounds()))
  sizes.visible = false
  scene.add(sizes)
  return {
    canvas: renderer.domElement,
    aim,
    visit,
    pick,
    pose,
    /** Réglages faits à la main : protecteur, cales de côté, pieds. */
    adjust: (id: 'protecteur' | 'presseurs' | 'pieds', mm: number) => {
      if (id === 'pieds') machine.stand(mm)
      else machine.slide(id, mm)
      if (id === 'protecteur') tell({ raise: mm })
      redraw()
    },
    /** Butée bloquée par ses molettes, ou libre. */
    lock: (held: boolean) => {
      machine.lock(held)
      tell({ held })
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
    /** État montré par l'application : la carte bouge ou non. */
    tell,
    /** Allume ou éteint l'écran du téléphone. */
    power,
    onPhone: (act: typeof onPhone) => {
      onPhone = act
    },
    /** Mise à zéro : ce que montrent la machine et le téléphone ; null : finie. */
    zeroing: (next: { live: Live; guide: Guide; stage: Stage; steer: Steer } | null) => {
      steer = next?.steer ?? null
      guide = next?.guide ?? null
      machine.show(next?.stage ?? null)
      if (!next) {
        // la fin du guide n'a rien décalé ici : la machine dessinée connaît déjà ses zéros
        tell({ say: '', mode: 'Idle' })
        return redraw()
      }
      machine.move(next.live.carriage, next.live.fence)
      tell({ mode: next.live.mode, tip: next.live.tip, carriage: next.live.carriage, fence: next.live.fence, say: next.live.say })
      redraw()
    },
    /** Va voir l'endroit dont parle l'étape. */
    watch: (where: Look) => {
      const { target, size, from } = LOOKS[where]
      unlight()
      look(new THREE.Vector3(...target), size, new THREE.Vector3(...from))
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
