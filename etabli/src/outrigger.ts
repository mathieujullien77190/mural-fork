import * as THREE from 'three'
import { block, board } from '#lib/three'
import { outriggerHung } from './calc/clamp-rack.ts'
import { CLAMP, HALF, HOLD, JAW, OUTRIGGER, outrigger } from './calc/outrigger.ts'
import { PANEL, type Layout } from './calc/layout.ts'
import { box, paint, rod, slab, type Chunk } from './shapes.ts'

/** Le corps du serre-joint, qui monte ou descend. */
export const SLIDER = 'corps du serre-joint'
/** Son serre-joint, forme estimée sur photo : un bras au-dessus de `top`, l'autre sous `low`. Origine : sa barre passe devant z = 0, ses bras vont vers −z ; `x` : son milieu ; `end` : le bas de sa barre. Le corps est à part : il coulisse. */
export const createClamp = (x: number, top: number, low: number, end = low - 210): { clamp: THREE.Group; body: THREE.Group } => {
  const [grey, green, yellow, steel] = [paint(0x3a3f45), paint(0x2fa58a), paint(0xf0b01e), paint(0x26282b, 0.4, 0.6)]
  const [thick, wide] = CLAMP.bar
  const [near, far] = [5, 5 - CLAMP.throat]
  // chaque morceau s'arrête où l'autre commence : deux faces au même endroit scintillent
  const side = (points: [number, number][]) => new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)))
  // le corps coulisse sur la barre : plus haut à gauche, sous la cale
  const [clamp, body] = [new THREE.Group(), new THREE.Group()]
  clamp.add(
    box(steel, [x - thick / 2, end, near], [x + thick / 2, top + 30, near + wide]),
    box(green, [x - 12, top, far], [x + 12, top + 12, near]),
    slab(grey, side([[far + 20, top + 12], [near, top + 12], [near, top + 8], [near + wide + 6, top + 8], [near + wide + 6, top + 50], [near - 8, top + 50]]), x - 11, x + 11),
    rod(yellow, 13, [x - 15, top + 34, near + 8], [x + 15, top + 34, near + 8]),
  )
  body.add(
    box(green, [x - 12, low - 12, far], [x + 12, low, near]),
    slab(grey, side([[far + 20, low - 12], [near, low - 12], [near, low - 4], [near + wide + 8, low - 4], [near + wide + 8, low - 24], [near + 110, low - 6], [near + 112, low - 16], [near + 50, low - 45], [near + wide + 6, low - 105], [near - 4, low - 105]]), x - 12, x + 12),
    slab(green, side([[near + 46, low - 50], [near + 118, low - 82], [near + 116, low - 94], [near + 38, low - 66]]), x - 8, x + 8),
    slab(yellow, side([[near + 32, low - 82], [near + 66, low - 104], [near + 62, low - 114], [near + 26, low - 96]]), x - 7, x + 7),
  )
  return { clamp, body }
}
export const CLAMP_NAME = 'Serre-joint Wolfcraft EHZ 65-150'
/** Rangée au mur, à la demande de l'utilisateur : debout sur son côté, le dessous contre le mur. */
export const createOutriggerHung = (l: Layout, pine: THREE.Material): { tool: THREE.Group; hooks: THREE.Group } => {
  const { from, to, middle, hooks } = outriggerHung(l)
  const inner = new THREE.Group().add(...outrigger().map((p) => (p.panel ? board(p.from, p.to) : block(p.from, p.to, pine))))
  inner.position.set(...middle).negate()
  const tool = new THREE.Group().add(inner)
  tool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)))
  tool.position.set(...from).add(new THREE.Vector3(...to)).multiplyScalar(0.5)
  const steel = paint(0x26282b, 0.4, 0.6)
  // dans la fente, sous la butée du haut
  const pegs = new THREE.Group().add(...hooks.flatMap(([x, y, z]) => [rod(steel, 4, [x, y - 4, z], [x + HOLD.out, y - 4, z])]))
  return { tool, hooks: pegs }
}
/** Ses morceaux et son serre-joint : la barre passe devant le bord de la table, entre les deux butées, les bras pincent le pont et ce qu'il y a sous la table. Origine : la lame, le dessus et le bord des tables. */
export const createOutrigger = (pine: THREE.Material): Chunk[] => {
  const parts = outrigger().map((p): Chunk => {
    const object = new THREE.Group()
    object.add(p.panel ? board(p.from, p.to) : block(p.from, p.to, pine))
    const size = p.to.map((v, i) => Math.round(v - p.from[i])).sort((a, b) => b - a)
    return { what: `${p.name} : ${size.join(' × ')} mm`, object }
  })
  const { clamp, body } = createClamp(OUTRIGGER.at + HALF, OUTRIGGER.high + PANEL, JAW.right)
  body.name = SLIDER
  const what = CLAMP_NAME
  return [...parts, { what, object: clamp }, { what, object: body }]
}
