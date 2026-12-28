import * as THREE from 'three'
import { PAIR, rounded, type Vec } from '#lib/hardware'
import { fuse, hexagon, material, strand, threadedRod } from '#lib/three'
import { CABLES, PROBE_END, SPLIT } from './calc/cables.ts'
import { STICK } from './calc/layout.ts'
import { REST, ZERO } from './calc/plates.ts'

// Plaque et pince de zéro : rangées, l'une dans le bandeau, l'autre sous le plateau, puis en place pour régler la hauteur. Fil bleu : la pince. Fil noir : la plaque.

type Matters = Record<'steel' | 'bolt' | 'brushed' | 'black', THREE.Material>
export interface ZeroPiece {
  label: string
  object: THREE.Object3D
  at: Vec
  wire?: true
  /** Suit la fraise. */
  rides?: true
}
const [BLUE, BLACK] = PAIR
const SIZE = ZERO.size
const labels = { plate: 'Plaque de zéro', ground: 'Pince crocodile : fil noir, à pincer sur la vis de la plaque', clip: 'Pince crocodile : fil bleu, à pincer sur la queue de la fraise', black: 'Fil noir : de la carte (G) à sa pince', blue: 'Fil bleu : de la carte (S) à la pince' }
const PROBE = CABLES.find((c) => c.socket === 'Probe')!.wires!
/** Un fil d'un seul tenant : de la carte à la séparation, puis par `way`. `k` : 0 le bleu, 1 le noir. */
export const wholeWire = (k: 0 | 1, way: Vec[], bend: number): Vec[] => [...[...PROBE.wires[k]].reverse(), ...rounded([PROBE_END.pins[k], ...way], bend, 3).slice(1)]
const wire = (k: 0 | 1, way: Vec[], bend: number) => new THREE.Mesh(strand(wholeWire(k, way, bend), PROBE.r), material(PAIR[k]))

/** Pince crocodile en métal nu, 35 mm de long comme l'annonce, pointe vers x, épaisse de 6 vers z ; `open` : écart de chaque mâchoire ; `sleeve` : couleur du ruban, au bout où arrive le fil. */
const crocodile = (M: Matters, open: number, sleeve: typeof BLUE | typeof BLACK = BLUE): THREE.Group => {
  const g = new THREE.Group()
  // mâchoires un peu plus fines que le manchon : deux faces au même niveau scintillent
  const flat = (pts: number[][], m: THREE.Material, inset = 0) => {
    const s = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v + (u > 0 ? Math.sign(v) * open : 0))))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 6 - 2 * inset, bevelEnabled: false }).translate(0, 0, inset), m))
  }
  flat([[-8, -3.8], [4, -5.4], [4, -1.6], [-4, -0.4], [-4, 0.4], [4, 1.6], [4, 5.4], [-5, 4.4], [-7, 6], [-9.5, 6], [-9.5, 2.4], [-13, 2.2], [-13, -2.6]], M.brushed)
  flat([[-18.5, -2.4], [-13, -2.8], [-13, 2.4], [-18.5, 2.4]], material(sleeve))
  // rivet de l'axe
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 6.8, 20).rotateX(Math.PI / 2).translate(-3, 0, 3), M.steel))
  for (const k of [-1, 1]) flat([[3, 4.8 * k], [3, 2 * k], ...[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((u) => [u, (u % 2 ? 0.7 : 1.9) * k]), [16.5, 0.5 * k], [16.5, 2 * k]], M.brushed, 0.5)
  fuse(g)
  return g
}
/** Plaque carrée, face lisse en y = 0 ; `screw` : dessine aussi sa vis, au coin devant à gauche. */
const square = (M: Matters, screw: boolean): THREE.Group => {
  const g = new THREE.Group()
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(geo, m)
    o.position.set(x, y, z)
    g.add(o)
  }
  add(new THREE.BoxGeometry(SIZE - 0.4, ZERO.thick, SIZE - 0.4), M.brushed, 0, ZERO.thick / 2, 0)
  if (screw) {
    add(threadedRod(3, 15.9).clone(), M.bolt, STUD[0], 0.1, STUD[1])
    add(hexagon(5.5, 2.4).clone(), M.bolt, STUD[0], ZERO.thick + 1, STUD[1])
  }
  fuse(g)
  return g
}
/** Vis de la plaque posée sur la table (x, z), et hauteur de la pince sur elle, depuis la face lisse. */
const STUD = [-19, 19] as const
const GRIP = 10

const [sx, sy, sz] = SPLIT
const [HX, HY] = ZERO.exit
/** De la séparation au trou du support, sous le plateau, puis de l'autre côté. */
const [hz, hy] = REST.hole
const toRest: Vec[] = [[sx + 0.9, sy, sz + 9], [sx + 6, hy, sz + 13], [-150, hy, sz + 13], [-138, hy, hz], [-98, hy, hz]]
/** De la séparation au trou du bandeau. */
const toPlate: Vec[] = [[sx - 0.9, sy, sz + 7], [sx - 0.9, sy - 9, sz + 12], [HX - 12, HY - 9, sz + 12], [HX, HY, sz + 14]]
/** Pince rangée : son milieu ; elle monte sur la languette. */
const HOME: Vec = [REST.x + 5, REST.finger[1] - 5, REST.finger[0]]

/** Chemins des deux fils après leur séparation, rangés puis en place. */
export const STORED = ((): { blue: Vec[]; black: Vec[] } => {
  const [cx, cy] = ZERO.at
  const [ux, uy] = ZERO.screw
  const [on, high] = [ZERO.z + 1.5, ZERO.z + GRIP]
  // noir : deux tours autour de la plaque, vers elle, puis la pince mord sa vis
  const turns = Array.from({ length: 2 * 40 + 1 }, (_, i): Vec => {
    const r = cx - HX - (2 * i) / 40
    return [cx - r * Math.cos((2 * Math.PI * i) / 40), cy + r * Math.sin((2 * Math.PI * i) / 40), on]
  })
  return {
    // bleu : une boucle courte pend sous le support, jusqu'à la pince
    blue: [...toRest, [-98, HOME[1] - 48, hz], [HOME[0], HOME[1] - 48, HOME[2]], [HOME[0], HOME[1] - 17, HOME[2]]],
    black: [...toPlate, [HX, HY, on], ...turns.slice(2), [cx - 34, cy + 9, on + 4], [cx - 27, uy, high], [ux - 29, uy, high]],
  }
})()
const CLIP = -STICK + 12
/** `height` : hauteur de la fraise ; la pince la suit. */
export const usedWays = (height = 0): { blue: Vec[]; black: Vec[] } => {
  const front = ZERO.z + 22
  return {
    black: [...toPlate, [HX, HY, front], [HX, -50, front + 14], [HX, 14, 214], [-120, 1.2, 176], [-30, 1.2, 104], [STUD[0], GRIP, 70], [STUD[0], GRIP, STUD[1] + 29]],
    blue: [...toRest, [-60, -50, 86], [0, CLIP + height - 3, 62], [0, CLIP + height - 3, 26.5]],
  }
}
export const usedBlue = (height: number) => strand(wholeWire(0, usedWays(height).blue, 14), PROBE.r)

export const storedZero = (M: Matters): ZeroPiece[] => {
  const [cx, cy] = ZERO.at
  const [ux, uy] = ZERO.screw
  const plate = square(M, false)
  plate.rotation.x = Math.PI / 2
  // pointe en haut, une mâchoire de chaque côté de la languette
  const clip = crocodile(M, 1.6)
  clip.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)))
  return [
    { label: labels.plate, object: plate, at: [cx, cy, ZERO.z + 0.05] },
    { label: labels.ground, object: crocodile(M, 1, BLACK), at: [ux - 12, uy, ZERO.z + GRIP - 3] },
    { label: labels.clip, object: clip, at: [HOME[0] - 3, HOME[1], HOME[2]] },
    { label: labels.blue, object: wire(0, STORED.blue, 10), at: [0, 0, 0], wire: true },
    { label: labels.black, object: wire(1, STORED.black, 6), at: [0, 0, 0], wire: true },
  ]
}

/** En place : plaque sur l'anneau, face lisse dessous, une pince sur sa vis ; l'autre sur la queue de la fraise, sous la table. Fraise au ras, butée reculée. */
export const usedZero = (M: Matters): ZeroPiece[] => {
  const [clip, ground] = [crocodile(M, 2.4), crocodile(M, 1, BLACK)]
  // pointe vers le fond, mâchoires de chaque côté de la queue
  for (const o of [clip, ground]) o.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)))
  return [
    { label: labels.plate, object: square(M, true), at: [0, 0.05, 0] },
    { label: labels.ground, object: ground, at: [STUD[0], GRIP + 3, STUD[1] + 12] },
    { label: labels.clip, object: clip, at: [0, CLIP, 9], rides: true },
    { label: labels.black, object: wire(1, usedWays().black, 12), at: [0, 0, 0], wire: true },
    { label: labels.blue, object: wire(0, usedWays().blue, 14), at: [0, 0, 0], wire: true, rides: true },
  ]
}
