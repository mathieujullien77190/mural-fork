import { CUT_LONG, CUT_STEPS, runAt } from './calc/guide.ts'
import { TRIALS } from './calc/props.ts'
import * as THREE from 'three'
import { createDimensions, createHighlight, createRuler, createStudio, quality, type Dimension } from '#lib/three'
import { nb } from '#lib/ui'
import { BACK, layout, ROOM, type Layout, type P3, type Settings } from './calc/layout.ts'
import { STOP_PLACES, type StopPlace } from '#butee/sizes'
import { createMachine, type Choice, type Part, type Unit } from './machine.ts'
import type { RouterTable } from './router.ts'
import type { Duct, Hand } from './calc/hoses.ts'
import { WORKS, type Work } from './work.ts'
import { AISLE, FAR_WALL, MEASURED, RACK_DEPTH, RACK_HEIGHT, RACK_REACH, RACK_WIDTH, toWorld } from './calc/wood-rack.ts'

const cm = (mm: number) => `${nb(mm / 10, Number.isInteger(mm / 10) ? 0 : 1)} cm`

const dimensionsOf = (l: Layout): Dimension[] => {
  const one = (name: string, from: P3, to: P3, off: P3): Dimension => ({ label: `${name} : ${cm(Math.hypot(...to.map((v, i) => v - from[i])))}`, from, to, off })
  const [half, second] = [l.bays[0].wide / 2, l.bays[1]]
  const back = -l.settings.depth
  return [
    one('Longueur totale', [l.left, 0, 0], [l.right, 0, 0], [0, 0, 320]),
    one('Profondeur totale', [l.right, 0, 0], [l.right, 0, l.rows.derrière], [320, 0, 0]),
    one('Hauteur totale', [l.right, l.ground(l.right), l.rows.derrière], [l.right, BACK.height - BACK.below + BACK.over, l.rows.derrière], [320, 0, 0]),
    one('Du mur au milieu', [-ROOM.wall, 0, back], [0, 0, back], [0, 460, 0]),
    one('Du milieu au bout', [0, 0, back], [l.right, 0, back], [0, 460, 0]),
    one('Planche', [l.left, 0, 0], [l.joint, 0, 0], [0, 0, 160]),
    one('Planche', [l.joint, 0, 0], [-half, 0, 0], [0, 0, 160]),
    one('Centre', [-half, 0, 0], [half, 0, 0], [0, 0, 160]),
    one('Table', [half, 0, 0], [second.x - second.wide / 2, 0, 0], [0, 0, 160]),
    one('Affleureuse', [second.x - second.wide / 2, 0, 0], [second.x + second.wide / 2, 0, 0], [0, 0, 160]),
    one('Table', [second.x + second.wide / 2, 0, 0], [l.right, 0, 0], [0, 0, 160]),
    one('Profondeur', [l.right, 0, 0], [l.right, 0, back], [140, 0, 0]),
    one('Fond', [l.right, 0, back], [l.right, BACK.height - BACK.below, back], [140, 0, 0]),
    one('Hauteur à droite', [l.right, l.ground(l.right), 0], [l.right, 0, 0], [140, 0, 0]),
    one('Hauteur à gauche', [l.left, l.ground(l.left), 0], [l.left, 0, 0], [-140, 0, 0]),
    one('Hauteur au milieu', [half, l.ground(half), 0], [half, 0, 0], [0, 0, 60]),
  ]
}

/** Celles du range-bois, montrées avec lui. */
const rackDimensions = (l: Layout): Dimension[] => {
  const one = (name: string, from: P3, to: P3, off: P3): Dimension => ({ label: `${name} : ${cm(Math.round(Math.hypot(...to.map((v, i) => v - from[i]))))}`, from: toWorld(l, from), to: toWorld(l, to), off })
  const front = toWorld(l, [RACK_WIDTH / 2, 0, RACK_REACH])
  return [
    one('Range-bois, longueur', [0, RACK_HEIGHT, 0], [RACK_WIDTH, RACK_HEIGHT, 0], [0, 160, 0]),
    one('Profondeur', [0, 0, 0], [0, 0, RACK_REACH], [200, 0, 0]),
    one('Hauteur sans les pieds', [0, 0, RACK_DEPTH], [0, RACK_HEIGHT, RACK_DEPTH], [200, 0, 0]),
    { label: `Allée : ${cm(AISLE)}`, from: front, to: [front[0], front[1], 0], off: [0, 0, 0] },
  ]
}

/** Vue 3D de l'établi ; une machine se change en glissant. */
export const createScene = (host: HTMLElement, start: Settings, first: Choice, router: RouterTable) => {
  const { renderer, scene, camera, controls } = createStudio(host, { background: 0xdcd8d0, light: 0.7, near: 40, far: 30000, closest: 150, farthest: 14000 })
  const sun = new THREE.DirectionalLight(0xfff1de, 2.2)
  sun.position.set(300, 2800, 2200)
  sun.target.position.set(-450, -450, -300)
  sun.castShadow = true
  sun.shadow.mapSize.set(quality.shadow, quality.shadow)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 2.5
  Object.assign(sun.shadow.camera, { left: -3300, right: 3300, top: 1700, bottom: -1700, near: 200, far: 7000 })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14000, 9000, 140, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.95 }))
  ground.receiveShadow = true
  // le mur du fond, au bout de gauche, d'un mur à l'autre, sans dépasser derrière l'établi, à la demande de l'utilisateur ; vu de dehors, il s'efface. 10 cm sous le sol, qui descend
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(MEASURED.between, MEASURED.ceiling + 100).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xcfc8bb, roughness: 0.95 }))
  wall.receiveShadow = true
  // le mur d'en face, derrière le range-bois : on ne le voit que de l'établi
  const farWall = new THREE.Mesh(new THREE.PlaneGeometry(MEASURED.long, MEASURED.ceiling).rotateY(Math.PI), wall.material)
  farWall.receiveShadow = true
  // celui de derrière l'établi, pareil, à la demande de l'utilisateur : il disparaît vu de derrière. Un peu plus haut que le plafond mesuré, pour descendre jusqu'au sol en pente
  const nearWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.wall + ROOM.right, MEASURED.ceiling + 60), wall.material)
  nearWall.receiveShadow = true
  scene.add(sun, sun.target, ground, wall, farWall, nearWall)

  let dirty = true
  const redraw = () => {
    dirty = true
  }
  controls.addEventListener('change', redraw)

  const plan = layout(start)
  let machine = createMachine(plan, first, router)
  const sizes = createDimensions(dimensionsOf(plan))
  const rackSizes = createDimensions(rackDimensions(plan))
  const [parts, units] = [new Set<string>(), new Set<string>()]
  const highlight = createHighlight()
  let work: Work | null = null
  let stop: [place: StopPlace, arm: number] = [STOP_PLACES[0], 0]
  const state = { sizes: false, names: false, bin: 0, binGoal: 0, drawer: 0, drawerGoal: 0, guide: 0, guideGoal: 0, store: 0, tub: 0, tubGoal: 0, lid: 0, lidGoal: 0, duct: 'saw' as Duct, hand: false as Hand, stowed: { laser: true, mill: true } }
  // changer une machine : l'ancienne sort en glissant, puis la nouvelle entre
  let [current, next] = [first, first]
  let swap = [0, 0, 0]
  const ease = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1)
  const slide = () => {
    router.align(ease(state.guide))
    machine.suck(ease(state.guide), state.duct, state.hand)
    machine.slide(swap.map(ease), ease(state.bin), ease(state.drawer), ease(state.store), ease(state.tub), state.lid)
    redraw()
  }
  /** La rallonge à butée : montrée d'office à l'animation qui s'en sert, cachée aux autres, où le bois passerait dedans ; sinon, selon son bouton. À la demande de l'utilisateur. */
  const hiddenParts = () => {
    const out = worked()
    // rangée, ou en place
    if (!out.has('rallonge')) out.add('rallonge-rangée')
    return out
  }
  const worked = () => {
    const out = new Set(parts)
    // le chevron d'appui est rangé, ou en place : jamais les deux
    if (!work && !parts.has('appui')) out.add('appui-rangé')
    if (!work) return out
    if (WORKS[work].rest) out.delete('rallonge')
    else out.add('rallonge')
    // la planche du chevron d'appui est sur le passage du bois
    out.add('appui')
    out.add('cale-tige')
    out.add('brides')
    out.add('butée-auto')
    return out
  }
  const show = () => {
    machine.hide(hiddenParts(), units, state.names)
    machine.stop(...stop)
    machine.arm(!!work && WORKS[work].rest === 'gauche')
    machine.stow(state.stowed)
    slide()
    sizes.visible = state.sizes
    const rack = !parts.has('range-châssis')
    rackSizes.visible = state.sizes && rack
    farWall.visible = rack
    farWall.position.set(MEASURED.long / 2 - ROOM.wall, plan.floor + MEASURED.ceiling / 2, FAR_WALL + 1)
    nearWall.position.set((ROOM.right - ROOM.wall) / 2, plan.floor + MEASURED.ceiling / 2 - 30, FAR_WALL - MEASURED.between - 1)
    // le sol descend, comme dans son garage
    ground.position.y = -0.5
    const { position } = ground.geometry.attributes
    for (let i = 0; i < position.count; i++) position.setY(i, plan.ground(position.getX(i)))
    position.needsUpdate = true
    ground.geometry.computeVertexNormals()
    wall.position.set(-ROOM.wall, plan.floor + MEASURED.ceiling / 2 - 50, FAR_WALL - MEASURED.between / 2)
    redraw()
  }
  // mesure : elle s'accroche aux coins des pièces visibles
  const measure = createRuler({ host, canvas: renderer.domElement, camera, controls, meshes: () => machine.meshes.filter((m) => m.visible), redraw })
  scene.add(machine.group, sizes, rackSizes, measure.group)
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
  /** Le range-bois est caché au départ, à la demande de l'utilisateur. */
  let withRack = false
  /** Vue de départ : tout l'établi ; avec le range-bois, d'assez haut pour voir l'établi par-dessus lui. */
  const home = (smooth = false) => {
    const x = (plan.left + plan.right) / 2
    if (withRack) look(new THREE.Vector3(x, plan.floor / 2, (FAR_WALL - plan.settings.depth) / 2), 5200, new THREE.Vector3(0.35, 1, 1), smooth)
    else look(new THREE.Vector3(x, plan.floor / 2, -plan.settings.depth / 2), 3700, new THREE.Vector3(0.35, 0.5, 1), smooth)
  }
  /** Le range-bois, vu par-dessus l'établi. */
  const face = () => look(new THREE.Vector3(...toWorld(plan, [RACK_WIDTH / 2, RACK_HEIGHT / 2, RACK_DEPTH / 2])), 3300, new THREE.Vector3(0.45, 0.42, -1))
  /** Met une pièce en orange et va la voir ; encore une fois : la suivante. */
  const visit = (id: string): { index: number; total: number } | null => {
    const spots = machine.locate(id)
    if (!spots.length) return null
    const index = seen?.id === id ? (seen.index + 1) % spots.length : 0
    seen = { id, index }
    highlight.set(machine.meshesOf(id))
    const c = spots[index].getCenter(new THREE.Vector3())
    const under = c.y < -20
    look(c, THREE.MathUtils.clamp(spots[index].getSize(new THREE.Vector3()).length() * 1.5, 260, 6000), id.startsWith('range-') ? new THREE.Vector3(0.45, 0.35, -1) : new THREE.Vector3(c.x < 0 ? -0.6 : 0.6, under ? 0.05 : 0.6, 1))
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
    if (!measure.on() && Math.hypot(e.clientX - press[0], e.clientY - press[1]) <= 4 && !pick(e)) unlight()
  })

  const ray = new THREE.Raycaster()
  const pick = (e: MouseEvent): { part: Part; unit: Unit } | null => {
    if (measure.on()) return null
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
    const fresh = !camera.userData.sized
    camera.userData.sized = true
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (fresh) home()
    redraw()
  }).observe(host)
  /** La coupe d'exemple montrée sur le chevron d'appui, et l'heure de son animation, `null` à l'arrêt. */
  let cut = 0
  let cutClock: number | null = null
  const rebuild = (choice: Choice) => {
    measure.clear()
    unlight()
    scene.remove(machine.group)
    machine.dispose()
    machine = createMachine(plan, choice, router)
    if (cut) machine.tryCut(cut)
    scene.add(machine.group)
    current = choice
    show()
  }
  // ---- animations du travail ----
  let [clock, started, running] = [0, false, false]
  /** Le début d'un tour attend que la machine soit en place et immobile. */
  const labour = (seconds: number) => {
    if (!work) return
    const { machine: wanted, bay, view, long, ready, still: frozen } = WORKS[work]
    if (current[bay] !== wanted || current.some((v, i) => v !== next[i]) || swap.some((v) => v) || state.guide !== guideGoal()) return
    if (!started) {
      started = true
      clock = running && still ? frozen : ready
      const x = plan.bays[bay].x
      look(new THREE.Vector3(x, 160, -280), view, new THREE.Vector3(bay ? 0.55 : 0.4, 0.45, 1))
    } else if (still || !running) return
    clock = (clock + (still || !running ? 0 : seconds)) % long
    machine.work(work, clock)
    redraw()
  }
  /** Dit l'étape en cours à la page, une fois par étape ; après la dernière, leur nombre : c'est fini. */
  let [step, tell]: [number, (index: number) => void] = [-1, () => {}]
  const near = () => [new THREE.Vector3(plan.prop, 60, TRIALS[cut].at), 2300, new THREE.Vector3(-0.55, 0.75, 1)] as const
  const tellStep = () => {
    const now = runAt(TRIALS[cut], cutClock!).step
    if (now === step) return
    // de loin tant que tout vient des rangements, puis de près
    if (CUT_STEPS[now].id === 'guide' && !still) look(...near())
    tell((step = now))
  }
  /** La coupe en biais, du début à la fin, une fois lancée. */
  const saw = (seconds: number) => {
    if (cutClock === null || still) return
    // une seule fois, à la demande de l'utilisateur : à la fin, tout revient à sa place
    if (cutClock + seconds >= CUT_LONG) {
      cutClock = null
      machine.sawCut(null)
      tell(CUT_STEPS.length)
      return redraw()
    }
    cutClock += seconds
    machine.sawCut(cutClock)
    tellStep()
    redraw()
  }
  /** La butée de l'affleureuse : alignée si le bouton est appuyé, ou si l'animation s'en sert. */
  const guideGoal = () => (work && WORKS[work].guide ? 1 : state.guideGoal)
  const toward = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step))
  /** Avance d'un pas tout ce qui glisse. */
  const move = (seconds: number) => {
    const step = still ? 1 : seconds / 1.2
    const change = [0, 1, 2].filter((i) => current[i] !== next[i])
    const goals = [0, 1, 2].map((i) => (change.includes(i) && current[i] ? 1 : 0))
    // la raboteuse sort de son rangement avant d'aller au centre, et y rentre en glissant quand elle le quitte
    const storeGoal = current[0] === 'raboteuse' || next[0] === 'raboteuse' ? 1 : 0
    if (change.length && change.every((i) => swap[i] === goals[i]) && (next[0] !== 'raboteuse' || state.store === 1)) {
      const entering = next
      swap = swap.map((v, i) => (change.includes(i) ? (entering[i] ? 1 : 0) : v))
      rebuild(entering)
      return
    }
    if (state.bin === state.binGoal && state.drawer === state.drawerGoal && state.guide === guideGoal() && state.tub === state.tubGoal && state.lid === state.lidGoal && state.store === storeGoal && swap.every((v, i) => v === goals[i])) return
    state.bin = toward(state.bin, state.binGoal, step)
    state.drawer = toward(state.drawer, state.drawerGoal, step)
    state.store = toward(state.store, storeGoal, step)
    state.tub = toward(state.tub, state.tubGoal, step)
    state.lid = toward(state.lid, state.lidGoal, step / 2)
    state.guide = toward(state.guide, guideGoal(), step)
    swap = swap.map((v, i) => toward(v, goals[i], step))
    // la pièce mesurée a pu bouger
    measure.moved()
    slide()
  }
  let last = performance.now()
  renderer.setAnimationLoop((t: number) => {
    const seconds = Math.min(0.1, Math.max(0, t - last) / 1000)
    last = t
    if (!host.clientWidth) return
    move(seconds)
    labour(seconds)
    saw(seconds)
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
    /** Change les machines, en glissant. */
    change: (choice: Choice) => {
      next = choice
      redraw()
    },
    /** Lance l'animation choisie, en boucle, ou l'arrête et remet le bois à son départ. */
    run: (on: boolean) => {
      running = on
      if (!work) return
      const { ready, still: frozen } = WORKS[work]
      if (!started) return
      clock = on && still ? frozen : ready
      machine.work(work, clock)
      redraw()
    },
    /** Pose le bois d'une animation, prête à partir ; `null` : tout reprend sa place. */
    work: (what: Work | null) => {
      if (what) measure.clear()
      machine.work(null)
      work = what
      started = running = false
      show()
      redraw()
    },
    /** Butée automatique : à sa place, le bras en `u`. */
    stop: (place: StopPlace, u: number) => {
      stop = [place, u]
      machine.stop(place, u)
      redraw()
    },
    /** Une autre coupe d'exemple sur le chevron d'appui. */
    tryCut: (n: number) => {
      measure.clear()
      unlight()
      cut = n
      machine.tryCut(n)
      show()
    },
    /** Lance la coupe choisie, une fois, ou remet la scie à son départ. */
    runCut: (on: boolean, onStep: (index: number) => void = () => {}) => {
      if (!on && cutClock === null) return
      measure.clear()
      // sans animation : à moitié du trait
      const sawing = CUT_STEPS.findIndex((s) => s.id === 'coupe')
      cutClock = on ? (still ? CUT_STEPS.slice(0, sawing).reduce((n, s) => n + s.long, 0) + CUT_STEPS[sawing].long / 2 : 0) : null
      machine.sawCut(cutClock)
      ;[step, tell] = [-1, onStep]
      if (on) tellStep()
      if (on && still) look(...near())
      else if (on) look(new THREE.Vector3(600, 0, 1000), 5600, new THREE.Vector3(0.45, 1, 0.9))
      redraw()
    },
    /** Outil de mesure ; `tell` reçoit chaque mesure, ou rien quand elle s'efface. */
    measure: measure.use,
    /** Les repères écrits sur les chevrons : V1, H5, P9… */
    showNames: (on: boolean) => {
      state.names = on
      show()
    },
    showSizes: (on: boolean) => {
      state.sizes = on
      show()
    },
    openDrawers: (open: boolean) => {
      state.drawerGoal = open ? 1 : 0
      redraw()
    },
    /** Butée de l'affleureuse dans l'alignement du guide de la scie, ou reculée à fond. */
    alignGuide: (on: boolean) => {
      state.guideGoal = on ? 1 : 0
      redraw()
    },
    /** Le tuyau où l'aspirateur est branché. */
    suck: (on: Duct) => {
      state.duct = on
      slide()
    },
    /** Le tuyau à main et son embout, sur l'arrivée choisie, ou tenu à la perceuse. */
    showHand: (on: Hand) => {
      state.hand = on
      slide()
    },
    /** Rangés, ou posés sur la table. */
    stow: (on: { laser: boolean; mill: boolean }) => {
      state.stowed = on
      show()
    },
    /** Bac à copeaux, tiré pour le vider. */
    pullTub: (out: boolean) => {
      state.tubGoal = out ? 1 : 0
      redraw()
    },
    /** Caisse à copeaux sortie, son couvercle levé. */
    openCrate: (open: boolean) => {
      state.lidGoal = open ? 1 : 0
      redraw()
    },
    slideBins: (out: boolean) => {
      state.binGoal = out ? 1 : 0
      redraw()
    },
    showPart: (id: string, on: boolean) => toggle(parts, id, on),
    showUnit: (u: Unit, on: boolean) => toggle(units, u.key, on),
    /** Va voir le range-bois, ou revient à l'établi. */
    face: (on: boolean) => {
      withRack = on
      if (on) face()
      else home(true)
    },
    light,
    unlight,
    /** Noms des morceaux d'une pièce. */
    labelsOf: (id: string) => machine.meshes.filter((m) => (m.userData.part as Part).id === id).map((m) => (m.userData.unit as Unit).label),
  }
}
