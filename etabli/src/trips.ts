import * as THREE from 'three'
import { clampHung } from './calc/clamp-rack.ts'
import { PANEL, type Layout, type P3 } from './calc/layout.ts'
import { fromGuide, GUIDE, guidePlace, guideStored } from './calc/guide.ts'
import { plankBox, propBeam, propRisers, propStored, risersStored, TRIALS } from './calc/props.ts'
import { rackSamples, rackSpot } from './calc/wood-rack.ts'

/** Un trajet, du rangement à la place : où passe le milieu de la pièce, et son quart de tour par rapport à sa pose finale. `middle` : ce milieu, une fois posée. */
export interface Trip { middle: THREE.Vector3; stops: { at: THREE.Vector3; turn: THREE.Quaternion }[] }
const centre = ({ from, to }: { from: P3; to: P3 }) => new THREE.Vector3(...from).add(new THREE.Vector3(...to)).multiplyScalar(0.5)
const still = new THREE.Quaternion()
const about = (x: number, y: number, z: number, angle: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z), angle)
const smooth = (k: number) => k * k * (3 - 2 * k)
/** Sa planche dans le range-bois, de la largeur de la coupe choisie. */
export const sampleOf = (l: Layout, wide: number) => rackSamples(l).findIndex((s) => s.name.startsWith(`planche 200 × ${wide / 10},`))

/** D'où viennent le chevron, les rehausseurs et la planche, à la demande de l'utilisateur : de leurs rangements. */
export const tripsOf = (l: Layout, trial = TRIALS[0]): { beam: Trip; risers: Trip[]; plank: Trip; guide: Trip } => {
  const shift = (v: THREE.Vector3, x: number, y: number, z: number) => v.clone().add(new THREE.Vector3(x, y, z))
  // le chevron : debout, son bout de devant en haut ; décroché vers la droite, couché devant l'établi, puis glissé sous la table
  const beam = centre(propBeam(l))
  const hung = centre(propStored(l))
  const upright = about(1, 0, 0, -Math.PI / 2).multiply(about(0, 0, 1, Math.PI / 2))
  // les rehausseurs : levés de leur support, sortis par la droite, posés par-dessus
  const [set, kept] = [propRisers(l, trial), risersStored(l)]
  const side = about(0, 1, 0, Math.PI / 2)
  const risers = [0, 1].map((i): Trip => {
    // celui de dehors d'abord
    const [home, from] = [centre(set[i * 3]), centre(kept[(1 - i) * 3])]
    return { middle: home, stops: [{ at: from, turn: side }, { at: shift(from, 0, 90, 0), turn: side }, { at: shift(from, 420, 90, 0), turn: side }, { at: new THREE.Vector3(l.right + 420, 300, home.z), turn: side }, { at: shift(home, 0, 300, 0), turn: still }, { at: home, turn: still }] }
  })
  // la planche : sur chant et penchée dans le range-bois, tirée par le bout libre, puis posée à plat
  const sample = rackSamples(l)[sampleOf(l, trial.wide)]
  const spot = rackSpot(l)
  const lean = about(1, 0, 0, -(sample.tilt ?? 0))
  const inRack = new THREE.Vector3(...sample.to).sub(new THREE.Vector3(...sample.from)).multiplyScalar(0.5).applyQuaternion(lean).add(new THREE.Vector3(...sample.from))
  const stored = new THREE.Vector3(spot.x - inRack.x, spot.y + inRack.y, spot.z - inRack.z)
  const roll = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)))
  const onEdge = about(0, 1, 0, Math.PI).multiply(lean).multiply(roll)
  const plank = centre(plankBox(l, trial))
  const out = spot.x + 1100
  // le guide : tourné en biais entre les poteaux du centre, sorti devant, puis posé sur la planche
  const { turn } = guidePlace(l, trial)
  const rail = new THREE.Vector3(...fromGuide(l, [(GUIDE.from + GUIDE.to) / 2, PANEL / 2, GUIDE.wide / 2], trial))
  const lying = centre(guideStored(l).guideBox)
  const flat = about(0, 1, 0, -turn)
  const skew = about(0, 1, 0, -Math.PI / 6).multiply(flat)
  return {
    beam: { middle: beam, stops: [{ at: hung, turn: upright }, { at: shift(hung, 84, 0, 0), turn: upright }, { at: shift(hung, 84, 200, 0), turn: upright }, { at: shift(hung, 220, 200, 320), turn: upright }, { at: new THREE.Vector3(hung.x + 220, 250, 900), turn: upright }, { at: shift(beam, 0, 0, 760), turn: still }, { at: beam, turn: still }] },
    risers,
    guide: { middle: rail, stops: [{ at: lying, turn: flat }, { at: new THREE.Vector3(-127, lying.y, lying.z), turn: flat }, { at: new THREE.Vector3(-122, lying.y, -127), turn: skew }, { at: new THREE.Vector3(1000, lying.y, 521), turn: skew }, { at: new THREE.Vector3(1300, 300, 800), turn: skew }, { at: shift(rail, 0, 260, 120), turn: still }, { at: rail, turn: still }] },
    plank: { middle: plank, stops: [{ at: stored, turn: onEdge }, { at: new THREE.Vector3(out, stored.y, stored.z), turn: onEdge }, { at: new THREE.Vector3(out, 500, plank.z + 900), turn: onEdge }, { at: shift(plank, 0, 260, 500), turn: still }, { at: plank, turn: still }] },
  }
}
/** Un serre-joint, pris dans sa fente du râtelier, par devant. `body` : où est son corps, rangé, par rapport à sa pose serrée. */
export const clampTrip = (l: Layout, i: number, object: THREE.Object3D): { trip: Trip; body: number } => {
  const hung = clampHung(l, i)
  const [high, low] = [object.userData.top as number, object.userData.low as number]
  const middle = object.position.clone()
  const turn = about(0, 1, 0, hung.turn - object.rotation.y)
  const from = new THREE.Vector3(hung.at[0], hung.top - high, hung.at[2])
  const angle = object.rotation.y
  const open = middle.clone().add(new THREE.Vector3(Math.sin(angle) * 220, 0, Math.cos(angle) * 220))
  const over = (v: THREE.Vector3, x: number, z: number) => new THREE.Vector3(v.x + x, Math.max(420, middle.y + 420), v.z + z)
  return {
    trip: { middle, stops: [{ at: from, turn }, { at: from.clone().setX(from.x + 200), turn }, { at: over(from, 400, 0), turn }, { at: over(open, 0, 0), turn: still }, { at: open, turn: still }, { at: middle, turn: still }] },
    body: hung.low - hung.top - (low - high),
  }
}
/** Met un objet à la part `k` de son trajet, à vitesse égale ; `home` : sa position une fois posé. */
export const carry = (o: THREE.Object3D, home: THREE.Vector3, { middle, stops }: Trip, k: number) => {
  o.scale.setScalar(1)
  const turned: THREE.Quaternion = (o.userData.turned ??= o.quaternion.clone())
  const long = stops.slice(1).map((s, i) => Math.max(150, s.at.distanceTo(stops[i].at)))
  let left = smooth(Math.min(1, Math.max(0, k))) * long.reduce((a, b) => a + b, 0)
  let i = 0
  while (i < long.length - 1 && left > long[i]) left -= long[i++]
  const part = Math.min(1, left / long[i])
  const turn = stops[i].turn.clone().slerp(stops[i + 1].turn, part)
  o.quaternion.copy(turn).multiply(turned)
  o.position.copy(home).sub(middle).applyQuaternion(turn).add(stops[i].at.clone().lerp(stops[i + 1].at, part))
}
