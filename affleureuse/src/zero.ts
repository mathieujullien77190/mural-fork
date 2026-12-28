import * as THREE from 'three'
import { PAIR, rounded, type Vec } from '#lib/hardware'
import { fuse, material, strand } from '#lib/three'
import { CABLES, COIL, PROBE_END } from './calc/cables.ts'
import { STICK } from './calc/layout.ts'
import { ZERO } from './calc/plates.ts'

// Plaque et pince de zéro : rangées dans le bandeau, puis en place pour régler la hauteur. Fil bleu : la pince. Fil noir : la plaque.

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
/** Un fil d'un seul tenant : de la carte au trou du bandeau, puis par `way`. `k` : 0 le bleu, 1 le noir. */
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

/** Chemins des deux fils après le trou du bandeau, rangés puis en place. */
export const STORED = ((): { blue: Vec[]; black: Vec[] } => {
  const [x, y, z] = COIL.at
  const [sx, sy] = ZERO.screw
  const [hx, hy] = ZERO.exit
  const on = ZERO.z + ZERO.thick + 0.9
  // bleu : monte, puis quatre tours vers le milieu, jusqu'à la pince
  const blue = Array.from({ length: 4 * 40 + 1 }, (_, i): Vec => {
    const t = i / 40
    const r = COIL.radius - 0.9 - 1.8 * t
    return [x - r * Math.cos(2 * Math.PI * t), y + r * Math.sin(2 * Math.PI * t), z]
  })
  // noir : descend, suit le bord du logement, passe à plat dans la rainure, puis zigzague sur la plaque jusqu'à sa cosse
  const black = Array.from({ length: 12 }, (_, i): Vec => {
    const t = (Math.PI / 2) * (i / 11)
    return [x - (COIL.radius + 0.9) * Math.cos(t), y - (COIL.radius + 0.9) * Math.sin(t), z]
  })
  const [near, far] = [-151, -90]
  return {
    blue: [[hx + 0.9, hy, z], ...blue.slice(3, -6), [x - 17.8, y, z + 0.8], [x - 11.5, y, ZERO.z + 3.5]],
    black: [[hx - 0.9, hy, z], ...black.slice(2), [-170, ZERO.lane, z], [-160, ZERO.lane, on], [far, -100, on], [far, -86, on], [near, -86, on], [near, -73, on], [far, -73, on], [far, sy, on], [sx + 24, sy, on], [sx + 15, sy, on + 1]],
  }
})()
/** Milieu de la plaque en place, et sa cosse. */
const CENTRE = 8
const SCREW = [-31, CENTRE + 14] as const
const CLIP = -STICK + 12
/** `height` : hauteur de la fraise ; la pince la suit. */
export const usedWays = (height = 0): { blue: Vec[]; black: Vec[] } => {
  const [hx, hy] = ZERO.exit
  const front = ZERO.z + 22
  return {
    black: [[hx - 0.9, hy, front], [-222, -40, front + 8], [-205, -28, 214], [-205, 14, 214], [-190, 1.2, 176], [-110, 1.2, 90], [-74, 2, SCREW[1] + 6], [-60, ZERO.thick + 2, SCREW[1]], [SCREW[0] - 15, ZERO.thick + 2, SCREW[1]]],
    blue: [[hx + 0.9, hy, front], [-222, -112, front + 4], [-205, -146, front - 14], [-175, -146, 140], [-70, -70, 90], [0, CLIP + height - 3, 62], [0, CLIP + height - 3, 21]],
  }
}
export const usedBlue = (height: number) => strand(wholeWire(0, usedWays(height).blue, 14), PROBE.r)

export const storedZero = (M: Matters): ZeroPiece[] => {
  const [x, y] = COIL.at
  const [sx, sy] = ZERO.screw
  const [px, py] = ZERO.plate
  const on = ZERO.z + ZERO.thick
  const terminal = lug(M, false)
  terminal.rotation.z = Math.PI
  return [
    { label: labels.plate, object: new THREE.Mesh(new THREE.BoxGeometry(SIZE - 0.4, SIZE - 0.4, ZERO.thick), M.brushed), at: [px, py, ZERO.z + ZERO.thick / 2 + 0.05] },
    { label: 'Cosse du fil noir', object: terminal, at: [sx, sy, on + 0.05] },
    { label: labels.clip, object: crocodile(M, 0), at: [x, y, ZERO.z + 0.5] },
    { label: labels.blue, object: wire(0, STORED.blue, 4), at: [0, 0, 0], wire: true },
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
