import * as THREE from 'three'
import { takeFrom, type CadMesh } from '#lib/cad'
import { createHighlight, createStudio } from '#lib/three'
import { LIFT, TABLE } from './calc/layout.ts'
import { createMachine, type Part, type Unit } from './machine.ts'

export type View = 'tout' | 'fraise' | 'dessous' | 'cote' | 'arriere'
const VIEWS: Record<View, { target: [number, number, number]; size: number; from: [number, number, number] }> = {
  tout: { target: [0, -130, -60], size: 860, from: [0.7, 0.55, 1] },
  fraise: { target: [0, 15, -20], size: 260, from: [0.5, 0.6, 1] },
  dessous: { target: [0, -170, -60], size: 420, from: [0.35, 0.05, 1] },
  cote: { target: [295, -90, -120], size: 420, from: [1, 0.25, 0.35] },
  arriere: { target: [0, -180, -350], size: 760, from: [-0.5, 0.2, -1] },
}

/** Vue 3D de la table. */
export const createScene = (host: HTMLElement, modules: CadMesh[]) => {
  const { renderer, scene, camera, controls } = createStudio(host, { background: 0xdcd8d0, light: 0.7, near: 20, far: 9000, closest: 60, farthest: 3500 })
  const sun = new THREE.DirectionalLight(0xfff1de, 2.2)
  sun.position.set(500, 900, 700)
  sun.castShadow = true
  sun.shadow.mapSize.set(4096, 4096)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.8
  Object.assign(sun.shadow.camera, { left: -650, right: 650, top: 650, bottom: -650, near: 100, far: 2400 })
  scene.add(sun)
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1100, 40, 1000), new THREE.MeshStandardMaterial({ color: 0x9c8468, roughness: 0.85 }))
  bench.position.set(0, TABLE.floor - 20.5, -60)
  bench.receiveShadow = true
  const machine = createMachine(takeFrom(modules))
  scene.add(bench, machine.group)

  // pièce de bois posée contre la butée : montre ce que la fraise enlève
  const plank = new THREE.MeshStandardMaterial({ color: 0xd9b27c, roughness: 0.8, transparent: true, opacity: 0.55, depthWrite: false })
  const work = new THREE.Mesh(new THREE.BufferGeometry(), plank)
  work.receiveShadow = true
  scene.add(work)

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
    if (Math.hypot(e.clientX - press[0], e.clientY - press[1]) <= 4) unlight()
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

  // ---- réglages : la machine va vers sa cible, comme les moteurs ----
  const now = { height: 0, fence: 40 }
  const goal = { ...now }
  const place = () => {
    machine.move(now.height, now.fence)
    work.position.z = -now.fence
    redraw()
  }
  /** Bout de planche entaillé, en coupe : `width` et `depth` de l'entaille, à `gap` de la butée. */
  const setWork = (o: { gap: number; width: number; depth: number } | null) => {
    work.visible = Boolean(o)
    work.geometry.dispose()
    if (!o) return redraw()
    const [t, w] = [Math.max(18, o.depth + 6), Math.max(70, o.gap + o.width + 25)]
    const [a, b, d] = [o.gap, o.gap + o.width, Math.min(o.depth, t - 1)]
    const line = d < 0.05 ? [[0, 0], [w, 0], [w, t], [0, t]] : a < 0.05 ? [[0, d], [b, d], [b, 0], [w, 0], [w, t], [0, t]] : [[0, 0], [a, 0], [a, d], [b, d], [b, 0], [w, 0], [w, t], [0, t]]
    // z vers soi devient -x du contour : la planche court le long de x
    work.geometry = new THREE.ExtrudeGeometry(new THREE.Shape(line.map(([z, y]) => new THREE.Vector2(-z, y + 0.2))), { depth: 260, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-130, 0, 0)
    redraw()
  }

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(w, h)
    const first = camera.aspect === 1
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (first) aim('tout', false)
    redraw()
  }
  new ResizeObserver(resize).observe(host)
  let spinning = false
  let last = performance.now()
  renderer.setAnimationLoop((t: number) => {
    const seconds = Math.min(0.1, Math.max(0, t - last) / 1000)
    last = t
    if (!host.clientWidth) return
    // la butée recule avant que la fraise monte tout en haut : la vitre est sur son chemin
    const order = goal.height > LIFT.work && now.fence < goal.fence ? (['fence'] as const) : (['height', 'fence'] as const)
    for (const k of order) {
      if (k === 'fence' && now.height > LIFT.work && goal.fence < now.fence) continue
      const speed = k === 'height' ? 45 : 90
      const d = goal[k] - now[k]
      if (!d) continue
      now[k] = still || Math.abs(d) <= speed * seconds ? goal[k] : now[k] + Math.sign(d) * speed * seconds
      place()
    }
    // 2 tours par seconde : à la vraie vitesse, on ne verrait rien
    if (spinning) {
      machine.spin(seconds * 4 * Math.PI)
      redraw()
    }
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
  place()
  return {
    canvas: renderer.domElement,
    aim,
    visit,
    pick,
    setWork,
    setBit: (d: number, stick: number) => {
      // la fraise est refaite : son orange aussi
      if (seen?.id === 'fraise') unlight()
      machine.setBit(d, stick)
      redraw()
    },
    spin: (on: boolean) => {
      spinning = on
    },
    go: (height: number, fence: number) => {
      goal.height = height
      goal.fence = fence
    },
    showPart: (id: string, on: boolean) => toggle(hiddenParts, id, on),
    showUnit: (u: Unit, on: boolean) => toggle(hiddenUnits, u.key, on),
  }
}
