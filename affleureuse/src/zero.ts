import * as THREE from 'three'
import { PAIR, rounded, type Vec } from '#lib/hardware'
import { fuse, material, strand } from '#lib/three'
import { CABLES, PROBE_END, SPLIT } from './calc/cables.ts'
import { GAUGE, STICK } from './calc/layout.ts'
import { GROUND, REST, RUNS, ZERO } from './calc/plates.ts'

// Plaque de zéro, sous le protecteur, et pince de zéro, rangée sous le plateau ou en place pour régler la hauteur. Fil bleu : la pince. Fil noir : la plaque.

type Matters = Record<'steel' | 'brushed' | 'black', THREE.Material>
export interface ZeroPiece {
  label: string
  object: THREE.Object3D
  at: Vec
  wire?: true
  /** Suit la fraise. */
  rides?: true
}
const labels = { clip: 'Pince crocodile : fil bleu, à pincer sur la queue de la fraise', ground: 'Pince crocodile : fil noir, à pincer sur la vis de la plaque', black: 'Fil noir : de la carte (G) à sa pince', blue: 'Fil bleu : de la carte (S) à la pince' }
const PROBE = CABLES.find((c) => c.socket === 'Probe')!.wires!
/** Un fil d'un seul tenant : de la carte à la séparation, puis par `way`. `k` : 0 le bleu, 1 le noir. */
export const wholeWire = (k: 0 | 1, way: Vec[], bend: number): Vec[] => [...[...PROBE.wires[k]].reverse(), ...rounded([PROBE_END.pins[k], ...way], bend, 3).slice(1)]
const wire = (k: 0 | 1, way: Vec[], bend: number) => new THREE.Mesh(strand(wholeWire(k, way, bend), PROBE.r), material(PAIR[k]))

/** Pince crocodile en métal nu, 35 mm de long comme l'annonce, pointe vers x, épaisse de 6 vers z ; `open` : écart de chaque mâchoire ; `sleeve` : couleur du ruban, au bout où arrive le fil. */
const crocodile = (M: Matters, open: number, sleeve: (typeof PAIR)[number] = PAIR[0]): THREE.Group => {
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
const [sx, sy, sz] = SPLIT
/** De la séparation, contre le fond à côté du noir, par-dessus les deux câbles de la butée, puis sous le plateau jusqu'au trou du support. */
const [hz, hy] = REST.hole
const toRest: Vec[] = [[RUNS.blue, sy, sz], ...([[-100, 0], [-92, 2.4], [-67, 2.4], [-63, 4.4], [-51, 4.4], [-46, 0], [RUNS.top, 0]] as const).map(([y, out]): Vec => [RUNS.blue, y, sz + out]), [RUNS.blue, RUNS.top, hz], [-150, RUNS.top, hz], [-138, hy, hz], [-98, hy, hz]]
/** Pince rangée : son milieu ; elle monte sur la languette. */
const HOME: Vec = [REST.x + 5, REST.finger[1] - 5, REST.finger[0]]
const [gx, gz] = GROUND
/** Pince noire rangée : couchée sur le plateau, au bord de son trou. */
const LAID: Vec = [gx - 24, 0.6, gz]
/** Butée quand le zéro est montré, et pince noire sur le haut de la vis. */
export const SHOWN_AT = 33
const BITE: Vec = [ZERO.x - 10, 17.5, ZERO.deep - SHOWN_AT]
/** Le noir, contre le fond jusqu'à son dernier petit U, par-dessus les câbles de la butée. */
const up: Vec[] = [[-157, sy - 4, sz + 2], [-168, sy - 4, sz + 4.4], [-168, -184, sz + 4.4], [-168, -174, sz], [-168, -100, sz], [-168, -92, sz + 2.4], [-168, -62, sz + 2.4]]
/** Chemins des deux fils après leur séparation, les pinces rangées. */
export const STORED: { blue: Vec[]; black: Vec[] } = {
  // une boucle courte pend sous le support, jusqu'à la pince
  blue: [...toRest, [-98, HOME[1] - 48, hz], [HOME[0], HOME[1] - 48, HOME[2]], [HOME[0], HOME[1] - 17, HOME[2]]],
  // le mou pend sous la table, puis remonte par le trou
  black: [...up, [-168, -62, -304], [-164, -276, -302], [gx, -276, gz], [gx, 3, gz], [LAID[0] + 18, 3, gz]],
}
/** Plaque de zéro, sous la tablette du protecteur ; origine : sa face de dessous, au devant de la butée. Un trou taraudé. */
export const createPlate = (M: Matters): THREE.Mesh => {
  const { half, back, edge, plate } = GAUGE
  const s = new THREE.Shape([[-half, -edge], [half, -edge], [half, -back], [-half, -back]].map(([x, y]) => new THREE.Vector2(x, y)))
  s.holes = [new THREE.Path().absarc(ZERO.x, -ZERO.deep, 1.5, 0, 2 * Math.PI, true)]
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: plate, bevelEnabled: false }).rotateX(-Math.PI / 2), M.brushed)
}
const CLIP = -STICK + 12
/** `height` : hauteur de la fraise, que la pince bleue suit ; `distance` : place de la butée, que la noire suit. */
export const usedWays = (height = 0, distance = SHOWN_AT): { blue: Vec[]; black: Vec[] } => ({
  black: [...up, [-168, -62, -304], [gx, -40, gz], [gx, 14, gz], ...([[-124, 97, -72], [-104, 97, -26], [-92, 24, 4], [BITE[0] - 34, 20.5, BITE[2]], [BITE[0] - 17, 20.5, BITE[2]]] as Vec[]).map(([x, y, z]): Vec => [x, y, z + SHOWN_AT - distance])],
  blue: [...toRest, [-60, -50, 86], [0, Math.min(-29, CLIP + height - 3), 62], ...(height > 0 ? [[0, -29, 42] as Vec] : []), [0, CLIP + height - 3, 26.5]],
})
export const usedBlue = (height: number) => strand(wholeWire(0, usedWays(height).blue, 14), PROBE.r)
export const usedBlack = (distance: number) => strand(wholeWire(1, usedWays(0, distance).black, 12), PROBE.r)

export const storedZero = (M: Matters): ZeroPiece[] => {
  // pointe en haut, une mâchoire de chaque côté de la languette
  const clip = crocodile(M, 1.6)
  clip.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)))
  // couchée, pointe à gauche
  const ground = crocodile(M, 0, PAIR[1])
  ground.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)))
  return [
    { label: labels.clip, object: clip, at: [HOME[0] - 3, HOME[1], HOME[2]] },
    { label: labels.blue, object: wire(0, STORED.blue, 10), at: [0, 0, 0], wire: true },
    { label: labels.ground, object: ground, at: LAID },
    { label: labels.black, object: wire(1, STORED.black, 5), at: [0, 0, 0], wire: true },
  ]
}

/** En place : protecteur baissé, sa plaque sur la table, au-dessus de la fraise ; la pince bleue sur la queue de la fraise, sous la table, la noire sur la vis de la plaque. */
export const usedZero = (M: Matters): ZeroPiece[] => {
  const clip = crocodile(M, 2.4)
  // pointe vers le fond, mâchoires de chaque côté de la queue
  clip.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)))
  // l'autre arrive par la gauche, une mâchoire de chaque côté de la vis
  const ground = crocodile(M, 0.9, PAIR[1])
  ground.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)))
  return [
    { label: labels.ground, object: ground, at: BITE },
    { label: labels.black, object: wire(1, usedWays().black, 12), at: [0, 0, 0], wire: true },
    { label: labels.clip, object: clip, at: [0, CLIP, 9], rides: true },
    { label: labels.blue, object: wire(0, usedWays().blue, 14), at: [0, 0, 0], wire: true, rides: true },
  ]
}

/** Essai du contact : la pince bleue, tenue à la main, debout dans le trou de l'anneau, touche la plaque par-dessous. */
export const touchZero = (M: Matters): ZeroPiece[] => {
  const clip = crocodile(M, 0)
  clip.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)))
  return [
    { label: labels.clip, object: clip, at: [0, -16.5, 12.5] },
    { label: labels.blue, object: wire(0, [...toRest, [-60, -60, 86], [0, -62, 62], [0, -62, 9.5], [0, -34, 9.5]], 12), at: [0, 0, 0], wire: true },
  ]
}
