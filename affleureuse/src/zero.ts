import * as THREE from 'three'
import { PAIR, rounded, type Vec } from '#lib/hardware'
import { fuse, material, strand } from '#lib/three'
import { CABLES, PROBE_END, SPLIT } from './calc/cables.ts'
import { STICK } from './calc/layout.ts'
import { REST, ZERO } from './calc/plates.ts'

// Plaque et pince de zéro : rangées, l'une dans le bandeau, l'autre sous le plateau, puis en place pour régler la hauteur. Fil bleu : la pince. Fil noir : la plaque.

type Matters = Record<'steel' | 'brushed' | 'black', THREE.Material>
export interface ZeroPiece {
  label: string
  object: THREE.Object3D
  at: Vec
  wire?: true
  /** Suit la fraise. */
  rides?: true
}
const [BLUE, BLACK] = PAIR
const [, , SIZE] = ZERO.plate
const labels = { plate: 'Plaque de zéro : fil noir, vissé dessus', clip: 'Pince crocodile : fil bleu, à pincer sur la queue de la fraise', black: 'Fil noir : de la carte (G) à la plaque', blue: 'Fil bleu : de la carte (S) à la pince' }
const PROBE = CABLES.find((c) => c.socket === 'Probe')!.wires!
/** Un fil d'un seul tenant : de la carte à la séparation, puis par `way`. `k` : 0 le bleu, 1 le noir. */
export const wholeWire = (k: 0 | 1, way: Vec[], bend: number): Vec[] => [...[...PROBE.wires[k]].reverse(), ...rounded([PROBE_END.pins[k], ...way], bend, 3).slice(1)]
const wire = (k: 0 | 1, way: Vec[], bend: number) => new THREE.Mesh(strand(wholeWire(k, way, bend), PROBE.r), material(PAIR[k]))

/** Pince crocodile, pointe vers x, épaisse de 6 vers z ; `open` : écart de chaque mâchoire. */
const crocodile = (M: Matters, open: number): THREE.Group => {
  const g = new THREE.Group()
  const flat = (pts: number[][], m: THREE.Material) => {
    const s = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v + (u > 0 ? Math.sign(v) * open : 0))))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false }), m))
  }
  flat([[-8, -3.8], [4, -5.4], [4, -1.6], [-4, -0.4], [-4, 0.4], [4, 1.6], [4, 5.4], [-8, 3.8], [-13, 2], [-13, -2]], material(BLUE))
  for (const k of [-1, 1]) flat([[3, 4.8 * k], [3, 1.6 * k], ...[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((u) => [u, (u % 2 ? 0.7 : 1.9) * k]), [16.5, 0.5 * k], [16.5, 2 * k]], M.brushed)
  fuse(g)
  return g
}
/** Cosse à œil et son manchon, vers -x ; posée en z = 0. `nut` : dessine aussi la vis et l'écrou. */
const lug = (M: Matters, nut: boolean): THREE.Group => {
  const g = new THREE.Group()
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, z: number) => {
    const o = new THREE.Mesh(geo, m)
    o.position.set(x, 0, z)
    g.add(o)
  }
  const disc = (r: number, h: number, sides = 28) => new THREE.CylinderGeometry(r, r, h, sides).rotateX(Math.PI / 2)
  add(disc(3.4, 0.8), M.brushed, 0, 0.4)
  add(new THREE.BoxGeometry(6, 2.4, 0.8), M.brushed, -5, 0.4)
  add(new THREE.CylinderGeometry(1.8, 1.8, 9, 20).rotateZ(Math.PI / 2), M.black, -11, 1.9)
  if (nut) {
    add(disc(3.2, 2.4, 6), M.steel, 0, 2)
    add(disc(1.5, 7), M.steel, 0, 3.5)
  }
  fuse(g)
  return g
}

const [sx, sy, sz] = SPLIT
const [HX, HY] = ZERO.exit
/** De la séparation au trou du support, sous le plateau, puis de l'autre côté. */
const [hz, hy] = REST.hole
const toRest: Vec[] = [[sx + 0.9, sy, sz + 9], [sx + 6, hy, sz + 13], [-150, hy, sz + 13], [-138, hy, hz], [-98, hy, hz]]
/** De la séparation au trou du bandeau. */
const toPlate: Vec[] = [[sx - 0.9, sy, sz + 7], [sx + 4, HY, sz + 11], [HX, HY, sz + 11]]
/** Pince rangée : son milieu ; elle monte sur la languette. */
const HOME: Vec = [REST.x + 5, REST.finger[1] - 5, REST.finger[0]]

/** Chemins des deux fils après leur séparation, rangés puis en place. */
export const STORED = ((): { blue: Vec[]; black: Vec[] } => {
  const [ux, uy] = ZERO.screw
  const on = ZERO.z + ZERO.thick + 0.9
  const [near, far] = [-151, -90]
  // noir : par le trou du bandeau, puis en zigzag sur la plaque jusqu'à sa cosse
  const rows = [0, 1, 2, 3, 4, 5].map((i) => HY + ((uy - HY) * i) / 5)
  return {
    // bleu : une boucle courte pend sous le support, jusqu'à la pince
    blue: [...toRest, [-98, HOME[1] - 48, hz], [HOME[0], HOME[1] - 48, HOME[2]], [HOME[0], HOME[1] - 11.5, HOME[2]]],
    black: [...toPlate, [HX, HY, on], [far, rows[0], on], ...[1, 2, 3, 4].flatMap((i): Vec[] => (i % 2 ? [[far, rows[i], on], [near, rows[i], on]] : [[near, rows[i], on], [far, rows[i], on]])), [far, uy, on], [ux + 24, uy, on], [ux + 15, uy, on + 1]],
  }
})()
/** Milieu de la plaque en place, et sa cosse. */
const CENTRE = 8
const SCREW = [-31, CENTRE + 14] as const
const CLIP = -STICK + 12
/** `height` : hauteur de la fraise ; la pince la suit. */
export const usedWays = (height = 0): { blue: Vec[]; black: Vec[] } => {
  const front = ZERO.z + 22
  return {
    black: [...toPlate, [HX, HY, front], [HX, -50, front + 14], [HX, 14, 214], [-160, 1.2, 176], [-110, 1.2, 90], [-74, 2, SCREW[1] + 6], [-60, ZERO.thick + 2, SCREW[1]], [SCREW[0] - 15, ZERO.thick + 2, SCREW[1]]],
    blue: [...toRest, [-60, -50, 86], [0, CLIP + height - 3, 62], [0, CLIP + height - 3, 21]],
  }
}
export const usedBlue = (height: number) => strand(wholeWire(0, usedWays(height).blue, 14), PROBE.r)

export const storedZero = (M: Matters): ZeroPiece[] => {
  const [sx, sy] = ZERO.screw
  const [px, py] = ZERO.plate
  const on = ZERO.z + ZERO.thick
  const terminal = lug(M, false)
  terminal.rotation.z = Math.PI
  // pointe en haut, une mâchoire de chaque côté de la languette
  const clip = crocodile(M, 1.6)
  clip.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)))
  return [
    { label: labels.plate, object: new THREE.Mesh(new THREE.BoxGeometry(SIZE - 0.4, SIZE - 0.4, ZERO.thick), M.brushed), at: [px, py, ZERO.z + ZERO.thick / 2 + 0.05] },
    { label: 'Cosse du fil noir', object: terminal, at: [sx, sy, on + 0.05] },
    { label: labels.clip, object: clip, at: [HOME[0] - 3, HOME[1], HOME[2]] },
    { label: labels.blue, object: wire(0, STORED.blue, 10), at: [0, 0, 0], wire: true },
    { label: labels.black, object: wire(1, STORED.black, 6), at: [0, 0, 0], wire: true },
  ]
}

/** En place : plaque sur l'anneau, face lisse dessous ; pince sur la queue de la fraise, sous la table. Fraise au ras, butée reculée. */
export const usedZero = (M: Matters): ZeroPiece[] => {
  const terminal = lug(M, true)
  terminal.rotation.x = -Math.PI / 2
  const clip = crocodile(M, 2.4)
  // pointe vers le fond, mâchoires de chaque côté de la queue
  clip.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)))
  return [
    { label: labels.plate, object: new THREE.Mesh(new THREE.BoxGeometry(SIZE, ZERO.thick, SIZE), M.brushed), at: [0, ZERO.thick / 2 + 0.05, CENTRE] },
    { label: 'Cosse du fil noir', object: terminal, at: [SCREW[0], ZERO.thick + 0.1, SCREW[1]] },
    { label: labels.clip, object: clip, at: [0, CLIP, 9], rides: true },
    { label: labels.black, object: wire(1, usedWays().black, 12), at: [0, 0, 0], wire: true },
    { label: labels.blue, object: wire(0, usedWays().blue, 14), at: [0, 0, 0], wire: true, rides: true },
  ]
}
