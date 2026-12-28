import * as THREE from 'three'
import { takeFrom, type CadMesh } from '#lib/cad'
import { createDimensions, createHighlight, createStudio, quality } from '#lib/three'
import { FLOOR, LASER_X, LID, WOOD } from './calc/layout.ts'
import { SHEET_AT, type LaserPath } from './calc/motion.ts'
import { dimensionsOf } from './dimensions.ts'
import { createMachine, type Part, type Unit } from './machine.ts'

type P = [number, number, number]
export type View = 'tout' | 'tete' | 'moteur' | 'boite' | 'arriere'
/** Vue 3D de la découpeuse. */
export const createScene = (host: HTMLElement, modules: CadMesh[]) => {
  const { renderer, scene, camera, controls } = createStudio(host, { background: 0xd9d6d0, light: 0.75, near: 20, far: 16000, closest: 60, farthest: 7000 })
  const sun = new THREE.DirectionalLight(0xfff1de, 2.3)
  sun.position.set(1100, 2300, 1700)
  sun.castShadow = true
  sun.shadow.mapSize.set(quality.shadow, quality.shadow)
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 1.6
  Object.assign(sun.shadow.camera, { left: -1500, right: 1500, top: 1500, bottom: -1500, near: 200, far: 5500 })
  scene.add(sun)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4200, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb7b2a9, roughness: 0.95 }))
  floor.position.y = FLOOR - 0.5
  floor.receiveShadow = true
  const machine = createMachine(takeFrom(modules))
  scene.add(floor, machine.group)

  // traits coupés, au ras du bois ; ce qui reste à couper, en clair
  const trace = (color: number, opacity: number) => {
    const l = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color, transparent: true, opacity }))
    l.visible = false
    l.frustumCulled = false
    scene.add(l)
    return l
  }
  const [plan, burnt] = [trace(0x9c6b3a, 0.5), trace(0x1a0d05, 1)]
  // éclat bleu sur les pièces autour du point de coupe
  const flash = new THREE.PointLight(0x4a7dff, 0, 700, 1.6)
  scene.add(flash)
  let route: LaserPath | null = null
  /** Rang du segment de chaque point coupé : combien sont dessinés en arrivant à lui. */
  let drawn: number[] = []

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
    const { beam, head } = machine.now
    const views: Record<View, { target: P; size: number; from: P }> = {
      tout: { target: [0, -230, 0], size: 2050, from: [0.62, 0.55, 1] },
      tete: { target: [beam + 40, 110, head], size: 420, from: [1, 0.45, 0.8] },
      moteur: { target: [beam - 40, 60, 500], size: 380, from: [-0.8, 0.6, 1] },
      boite: { target: [780, -510, 420], size: 460, from: [-0.15, 0.2, 1] },
      arriere: { target: [0, -150, -400], size: 1900, from: [-0.5, 0.35, -1] },
    }
    const { target, size, from } = views[v]
    look(new THREE.Vector3(...target), size, new THREE.Vector3(...from), smooth)
  }
  /** Met une pièce en orange et va la voir ; encore une fois : l'endroit suivant. */
  const visit = (id: string): { index: number; total: number } | null => {
    const spots = machine.locate(id)
    if (!spots.length) return null
    const index = seen?.id === id ? (seen.index + 1) % spots.length : 0
    seen = { id, index }
    highlight.set(machine.meshesOf(id))
    const c = spots[index].getCenter(new THREE.Vector3())
    look(c, THREE.MathUtils.clamp(spots[index].getSize(new THREE.Vector3()).length() * 1.3, 180, 2300), new THREE.Vector3(c.x < -200 ? -0.7 : 0.7, 0.5, 1))
    return { index, total: spots.length }
  }
  let press = [0, 0]
  renderer.domElement.addEventListener('pointerdown', (e) => {
    press = [e.clientX, e.clientY]
  })
  renderer.domElement.addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - press[0], e.clientY - press[1]) <= 4) unlight()
  })

  const [hiddenParts, hiddenUnits] = [new Set<string>(), new Set<string>()]
  let bare = false
  /** Ce que « Sans les tôles » enlève d'un coup. */
  const SKIN = ['parois', 'capot', 'fenetre']
  const apply = () => {
    machine.hide(new Set([...hiddenParts, ...(bare ? SKIN : [])]), hiddenUnits)
    redraw()
  }
  const toggle = (set: Set<string>, key: string, on: boolean) => {
    if (on) set.delete(key)
    else set.add(key)
    apply()
  }
  const ray = new THREE.Raycaster()
  const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent))
  const pick = (e: MouseEvent): { part: Part; unit: Unit } | null => {
    const r = renderer.domElement.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    const hit = ray.intersectObject(machine.group, true).find((h) => h.object.userData.part && shown(h.object))
    return hit ? { part: hit.object.userData.part as Part, unit: hit.object.userData.unit as Unit } : null
  }

  let thickness: number = WOOD.thick
  const pose = (beam: number, head: number, thick: number, fire: boolean) => {
    machine.move(beam, head, thick, fire)
    if (thick !== thickness) {
      thickness = thick
      machine.setWood(SHEET_AT.x, SHEET_AT.z, WOOD.length, WOOD.width, thick)
    }
    flash.position.set(beam + LASER_X, thick + 14, head)
    flash.intensity = fire ? 9000 : 0
    plan.position.y = burnt.position.y = thick + 0.4
    redraw()
  }
  const setPath = (p: LaserPath | null) => {
    route = p
    plan.visible = burnt.visible = Boolean(p)
    drawn = []
    if (p) {
      const at: number[] = []
      p.x.forEach((x, i) => {
        // une seule fois par contour : les passes suivantes refont le même trait
        if (p.pass[i] === 1) at.push(p.x[i - 1], 0, p.y[i - 1], x, 0, p.y[i])
        drawn.push(at.length / 3)
      })
      for (const l of [plan, burnt]) {
        l.geometry.dispose()
        l.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
      }
      burnt.geometry.setDrawRange(0, 0)
    }
    redraw()
  }
  const burn = (index: number, x: number, z: number) => {
    if (!route) return
    const n = drawn[index] ?? 0
    const at = burnt.geometry.attributes.position as THREE.BufferAttribute
    const home = plan.geometry.attributes.position as THREE.BufferAttribute
    at.copy(home)
    // le trait en cours s'arrête au point de coupe
    const live = index + 1 < route.pass.length && route.pass[index + 1] === 1
    if (live) at.setXYZ(n + 1, x, 0, z)
    at.needsUpdate = true
    burnt.geometry.setDrawRange(0, n + (live ? 2 : 0))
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
  pose(-LASER_X, 0, WOOD.thick, false)
  machine.setWood(SHEET_AT.x, SHEET_AT.z, WOOD.length, WOOD.width, WOOD.thick)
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
  const sizes = createDimensions(dimensionsOf())
  sizes.visible = false
  scene.add(sizes)
  let angle = 0
  let ask = 0
  const lid = (a: number) => {
    if (a === angle) return
    angle = a
    machine.openLid(a)
    redraw()
  }
  // capot du bouton : s'ouvre en douceur
  ticks.push((seconds) => {
    if (!ask) return
    const next = THREE.MathUtils.clamp(angle + ask * seconds * 60, 0, LID.open)
    lid(next)
    if (next === 0 || next === LID.open) ask = 0
  })
  return {
    canvas: renderer.domElement,
    aim, visit, pick, pose, setPath, burn,
    lid: (a: number) => {
      ask = 0
      lid(a)
    },
    swing: (open: boolean) => {
      ask = open ? 1 : -1
    },
    setBare: (on: boolean) => {
      bare = on
      apply()
    },
    onFrame: (tick: (seconds: number) => void) => {
      ticks.push(tick)
    },
    /** Cotes d'encombrement ; recule pour les voir toutes. */
    showSizes: (on: boolean) => {
      sizes.visible = on
      if (on) look(new THREE.Vector3(0, -230, 0), 2600, new THREE.Vector3(0.45, 0.6, 1))
      redraw()
    },
    showPart: (id: string, on: boolean) => toggle(hiddenParts, id, on),
    showUnit: (u: Unit, on: boolean) => toggle(hiddenUnits, u.key, on),
  }
}
