import * as THREE from 'three'
import { plywood, inkEdges } from '#lib/three'
import { CIRCULAR, CUT_LONG, CUT_STEPS, GUIDE, guideEnd, guidePlace, runAt, SLED } from './calc/guide.ts'
import { PANEL, type Layout, type P3 } from './calc/layout.ts'
import { PLANK, plankBox, TRIALS } from './calc/props.ts'
import { chance, dust } from './work.ts'
import { carry, clampTrip, tripsOf } from './trips.ts'
import { paint, rod, type Chunk } from './shapes.ts'

/** Ce qui bouge pendant la coupe en biais. */
export type Role = 'chevron' | 'rehausseur-0' | 'rehausseur-1' | 'planche' | 'trait' | 'table' | 'rehausseur' | 'guide' | 'guide-serré' | 'scie'
export interface Sample extends Chunk { info?: string; role?: Role }

/** Les serre-joints, dans l'ordre de leurs étapes. */
const CLAMP_STEPS = { table: 1, rehausseur: 1, 'guide-serré': 1 }
/** Presque rien : une pièce pas encore là, sans la sortir de la scène. */
const GONE = 1e-4
/**
 * L'animation de la coupe en biais, à la demande de l'utilisateur : planche, serre-joints, guide, scie, prise, coupe, puis tout s'enlève. L'ordre vient de `runAt`, contrôlé par `scripts/saw-cut.mjs`.
 * `samples` : les pièces déjà posées ; rend celles qui n'existent que pendant la coupe, et la pose à l'heure `t`, `null` : tout à sa place, scie au départ.
 */
export const createCutRun = (l: Layout, samples: Sample[], trial = TRIALS[0]): { chunks: Sample[]; pose: (t: number | null) => void } => {
  const { at, turn } = guidePlace(l, trial)
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const world = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(at[0] + x * cos + z * sin, at[1] + y, at[2] - x * sin + z * cos)
  const homes = samples.filter((s) => s.role).map(({ role, object }) => ({ role: role!, object, home: object.position.clone(), turned: object.quaternion.clone() }))
  const trips = tripsOf(l, trial)
  const jaws = new Map(homes.filter(({ role }) => role in CLAMP_STEPS).map(({ object }, i) => [object, clampTrip(l, i, object)]))
  const place = (o: THREE.Object3D, home: THREE.Vector3, k: number, away: readonly [number, number, number]) => {
    o.scale.setScalar(k > 0.01 ? 1 : GONE)
    o.position.set(home.x + away[0] * (1 - k), home.y + away[1] * (1 - k), home.z + away[2] * (1 - k))
  }

  // la planche coupée : deux morceaux, l'épaisseur du trait prise du côté de la table
  const plank = plankBox(l, trial)
  const slope = Math.tan((trial.turn * Math.PI) / 180)
  const half = trial.wide / 2
  const saw = 2.5 / Math.cos((trial.turn * Math.PI) / 180)
  const piece = (corners: [number, number][]) => {
    const shape = new THREE.Shape(corners.map(([x, z]) => new THREE.Vector2(x, plank.to[2] - z)))
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: PLANK.thick, bevelEnabled: false }), plywood(PLANK.thick))
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(l.prop, plank.from[1], plank.to[2])
    inkEdges(mesh, shape, PLANK.thick, 1)
    return new THREE.Group().add(mesh)
  }
  const edge = (x: number) => trial.at + x * slope
  const front = piece([[-half, edge(-half)], [half, edge(half)], [half, plank.to[2]], [-half, plank.to[2]]])
  const back = piece([[-half, plank.from[2]], [half, plank.from[2]], [half, edge(half) - saw], [-half, edge(-half) - saw]])

  // le trait qui avance, dessus et dessous : la lame arrive plus tôt en haut qu'en bas
  const reach = half / Math.cos((trial.turn * Math.PI) / 180)
  const dark = new THREE.MeshBasicMaterial({ color: 0x1d1712, side: THREE.DoubleSide })
  const chordAt = (up: number) => Math.sqrt(CIRCULAR.radius ** 2 - (CIRCULAR.radius - GUIDE.beyond - up) ** 2)
  const slits = [{ y: 0.9, ahead: chordAt(PLANK.thick) }, { y: -PLANK.thick - 0.9, ahead: chordAt(0) }].map(({ y, ahead }) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.5).rotateX(-Math.PI / 2).translate(0.5, y, -1.25), dark)
    return { mesh, ahead }
  })
  const kerf = new THREE.Group().add(...slits.map((s) => s.mesh))
  kerf.position.set(...at)
  kerf.rotation.y = turn

  const cut = CUT_STEPS.findIndex((s) => s.id === 'coupe')
  const begin = CUT_STEPS.slice(0, cut).reduce((n, s) => n + s.long, 0)
  const path = GUIDE.park - guideEnd(trial)
  const enter = begin + (CUT_STEPS[cut].long * (GUIDE.park - slits[0].ahead - reach)) / path
  const chips = dust(130, 3, enter, begin + CUT_STEPS[cut].long, (t) => [runAt(trial, t).x, 12, -14], (i) => [60 + chance(i, 1) * 200, 60 + chance(i, 2) * 160, -40 - chance(i, 3) * 200])
  const dusty = new THREE.Group().add(chips.mesh)
  dusty.position.copy(kerf.position)
  dusty.rotation.y = turn

  // son câble, jusqu'à la prise de droite : place et longueur pour voir ; refait à chaque image
  const outlet = l.outlets.at(-1)!
  const socket = new THREE.Vector3(outlet.x, (outlet.from[1] + outlet.to[1]) / 2, outlet.to[2])
  const rubber = paint(0x1c1d1f)
  const plug = new THREE.Group().add(rod(rubber, 19, [0, 0, 0], [0, 0, 36]), rod(rubber, 9, [0, 0, 36], [0, 0, 56]))
  const cable = new THREE.Mesh(new THREE.BufferGeometry(), rubber)
  cable.frustumCulled = false
  /** Du dos de la scie au bord de la planche, puis une boucle qui pend jusqu'à la prise, son bas à `low`. */
  const way = (x: number, up: number, low: number) => {
    const { x: a, y: b, z: c } = plug.position
    const grip = PANEL + SLED.plate + up
    const drop = world(GUIDE.park + 330, 20, -20)
    return new THREE.CatmullRomCurve3([
      world(x + 130, grip + 142, 36), world(x + 220, grip + 150, 30), world(Math.max(x + 260, GUIDE.park + 180), 75 + up / 2, -20), drop,
      new THREE.Vector3(drop.x - 20, (drop.y + low) / 2, drop.z), new THREE.Vector3((drop.x + a) / 2 + 60, low, (drop.z + c) / 2 + 80),
      new THREE.Vector3(a + 40, (low + b) / 2, c + 190), new THREE.Vector3(a, b, c + 50),
    ], false, 'centripetal')
  }
  /** Sa longueur ne change jamais, à la demande de l'utilisateur : il suit la scie, et sa boucle remonte quand elle s'éloigne. Juste assez long pour lever la scie au bout du trait, débranchée. */
  const high = socket.y - 90
  plug.position.set(socket.x, socket.y - 30, socket.z + 130)
  const length = way(guideEnd(trial), 260, high).getLength()
  const wire = (x: number, up: number) => {
    // plus bas, plus long : on cherche où pend la boucle
    let [a, b] = [l.floor + 20, high]
    for (let n = 0; n < 14; n++) {
      const middle = (a + b) / 2
      if (way(x, up, middle).getLength() > length) a = middle
      else b = middle
    }
    cable.geometry.dispose()
    cable.geometry = new THREE.TubeGeometry(way(x, up, b), 110, 4, 7)
    cable.userData.length = way(x, up, b).getLength() / length
  }

  // une forme dès le départ : le clic et la mesure lisent toutes les pièces
  wire(GUIDE.park, 0)

  const chunks: Sample[] = [
    { what: 'Exemple : morceau de devant', object: front },
    { what: 'Exemple : morceau du fond', object: back },
    { what: 'Exemple : trait coupé', object: kerf },
    { what: 'Exemple : sciure', object: dusty },
    { what: 'Exemple : fiche de la scie', object: plug, info: 'Branchée en dernier, débranchée avant de desserrer quoi que ce soit.' },
    { what: 'Exemple : câble de la scie', object: new THREE.Group().add(cable), info: 'Dessiné pour voir : sa vraie longueur n’est pas connue. Derrière la scie, jamais devant la lame.' },
  ]
  const extras = chunks.map((c) => c.object)
  const pose = (t: number | null) => {
    if (t === null) {
      for (const { object, home, turned } of homes) {
        place(object, home, 1, [0, 0, 0])
        object.quaternion.copy(turned)
      }
      for (const { object } of homes) if (jaws.has(object)) object.children[1].position.y = 0
      for (const o of extras) o.scale.setScalar(GONE)
      return
    }
    const r = runAt(trial, t)
    const clampSteps = { table: r.table, rehausseur: r.riser, 'guide-serré': r.clamps }
    const whole = !r.split
    for (const { role, object, home } of homes) {
      if (role === 'chevron') carry(object, home, trips.beam, r.beam)
      else if (role === 'rehausseur-0' || role === 'rehausseur-1') carry(object, home, trips.risers[role === 'rehausseur-0' ? 0 : 1], r.risers[role === 'rehausseur-0' ? 0 : 1])
      else if (role === 'planche') {
        carry(object, home, trips.plank, r.plank)
        if (!whole) object.scale.setScalar(GONE)
      } else if (role === 'trait') place(object, home, whole && r.plank === 1 ? 1 : 0, [0, 0, 0])
      else if (role === 'guide') place(object, home, r.guide, [0, 260, 120])
      else if (role === 'scie') {
        place(object, home, r.saw, [0, 260, 0])
        object.position.x += (r.x - GUIDE.park) * cos
        object.position.z -= (r.x - GUIDE.park) * sin
      } else {
        // il vient du râtelier, ouvert, ses bras autour du bois, puis son corps monte et serre
        const k = clampSteps[role]
        const { trip, body } = jaws.get(object)!
        const fly = Math.min(1, k / 0.8)
        carry(object, home, trip, fly)
        object.children[1].position.y = fly < 1 ? body * (1 - fly) - 25 * fly : -25 * (1 - (k - 0.8) / 0.2)
      }
    }
    place(front, new THREE.Vector3(), r.split ? r.front : 0, [0, 120, 900])
    place(back, new THREE.Vector3(), r.split ? r.back : 0, [0, 180, 900])
    // le trait : rien avant la lame, et plus rien une fois les morceaux séparés
    kerf.scale.setScalar(whole && r.x < GUIDE.park ? 1 : GONE)
    for (const { mesh, ahead } of slits) {
      const done = r.done ? -reach : Math.min(reach, Math.max(-reach, r.x - ahead))
      mesh.position.x = done
      mesh.scale.x = Math.max(GONE, reach - done)
    }
    dusty.scale.setScalar(1)
    chips.at(t % CUT_LONG)
    const wired = r.saw > 0.01
    plug.scale.setScalar(wired ? 1 : GONE)
    cable.parent!.scale.setScalar(wired ? 1 : GONE)
    if (!wired) return
    plug.position.set(socket.x, socket.y - 30 * (1 - r.plug), socket.z + 130 * (1 - r.plug))
    wire(r.x, 260 * (1 - r.saw))
  }
  pose(null)
  return { chunks, pose }
}
