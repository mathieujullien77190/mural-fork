import * as THREE from 'three'
import { PAIR, type Vec } from '#lib/hardware'
import { fuse, material, strands, tube } from '#lib/three'
import { COIL } from './calc/cables.ts'
import { STICK } from './calc/layout.ts'
import { ZERO } from './calc/plates.ts'

// Plaque et pince de zéro : rangées dans le bandeau, puis en place pour régler la hauteur. Fil bleu : la pince. Fil noir : la plaque.

type Matters = Record<'steel' | 'brushed' | 'black', THREE.Material>
export interface ZeroPiece {
  label: string
  object: THREE.Object3D
  at: Vec
  wire?: true
}
const [BLUE, BLACK] = PAIR
const [, , SIZE] = ZERO.plate
const WIRE = 0.7
const labels = { plate: 'Plaque de zéro : fil noir, vissé dessus', clip: 'Pince crocodile : fil bleu, à pincer sur la queue de la fraise', black: 'Fil noir : de la carte (G) à la plaque', blue: 'Fil bleu : de la carte (S) à la pince' }
const line = (way: Vec[], matter: string, bend = 6) => new THREE.Mesh(tube(way, WIRE, bend), material(matter))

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

export const storedZero = (M: Matters): ZeroPiece[] => {
  const [x, y, z] = COIL.at
  const [sx, sy] = ZERO.screw
  const [px, py] = ZERO.plate
  const on = ZERO.z + ZERO.thick
  // les deux fils côte à côte, en spirale vers le milieu, depuis leur trou ; le noir s'arrête à droite, le bleu fait un demi-tour de plus
  const spiral = (k: number, turns: number): Vec[] => Array.from({ length: Math.round(turns * 40) + 1 }, (_, i) => {
    const t = i / 40
    const r = COIL.radius + WIRE - 2.9 * t - 1.45 * k
    return [x - r * Math.cos(2 * Math.PI * t), y + r * Math.sin(2 * Math.PI * t), z]
  })
  const black = spiral(0, 2.5)
  const blue = spiral(1, 3)
  const over = ZERO.z + 11
  const terminal = lug(M, false)
  terminal.rotation.z = Math.PI / 2
  const [ex] = black[black.length - 1]
  return [
    { label: labels.plate, object: new THREE.Mesh(new THREE.BoxGeometry(SIZE - 0.4, SIZE - 0.4, ZERO.thick), M.brushed), at: [px, py, ZERO.z + ZERO.thick / 2 + 0.05] },
    { label: 'Cosse du fil noir', object: terminal, at: [sx, sy, on + 0.05] },
    { label: labels.clip, object: crocodile(M, 0), at: [x - 1.5, y, ZERO.z + 0.5] },
    { label: labels.blue, object: line([...blue, [x - 13.5, y, ZERO.z + 3.5]], BLUE, 0.3), at: [0, 0, 0], wire: true },
    { label: labels.black, object: line(black, BLACK, 0.3), at: [0, 0, 0], wire: true },
    { label: labels.black, object: line([[ex, y, z], [ex + 1.5, y, over], [-176, sy - 22, over], [sx - 3, sy - 26, over], [sx, sy - 22, on + 2.5], [sx, sy - 15, on + 1.9]], BLACK, 3), at: [0, 0, 0], wire: true },
  ]
}

/** En place : plaque sur l'anneau, face lisse dessous ; pince sur la queue de la fraise, sous la table. Fraise au ras, butée reculée. */
export const usedZero = (M: Matters): ZeroPiece[] => {
  const [hx, hy] = ZERO.exit
  const front = ZERO.z + 16
  const split: Vec = [hx + 6, hy, front]
  const centre = 8
  const [sx, sz] = [-31, centre + 14]
  const terminal = lug(M, true)
  terminal.rotation.x = -Math.PI / 2
  const clip = crocodile(M, 2.4)
  // pointe vers le fond, mâchoires de chaque côté de la queue
  clip.setRotationFromMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)))
  const height = -STICK + 12
  const pair = new THREE.Group()
  strands([[hx, hy, ZERO.z - 14], [hx, hy, front - 4], split], 2, 1.4, 4).forEach((s, i) => pair.add(new THREE.Mesh(s, material(PAIR[i]))))
  fuse(pair)
  return [
    { label: labels.plate, object: new THREE.Mesh(new THREE.BoxGeometry(SIZE, ZERO.thick, SIZE), M.brushed), at: [0, ZERO.thick / 2 + 0.05, centre] },
    { label: 'Cosse du fil noir', object: terminal, at: [sx, ZERO.thick + 0.1, sz] },
    { label: labels.clip, object: clip, at: [0, height, 9] },
    { label: 'Les deux fils, vers la carte', object: pair, at: [0, 0, 0], wire: true },
    { label: labels.black, object: line([split, [-216, -40, front + 2], [-205, -30, 206], [-205, 1.5, 206], [-186, 1.5, 190], [-110, 1.5, 100], [-62, 2, sz + 4], [-46, ZERO.thick + 2, sz]], BLACK), at: [0, 0, 0], wire: true },
    { label: labels.blue, object: line([split, [-222, -110, front], [-212, -138, front - 6], [-180, -140, 150], [-70, -60, 90], [0, height - 3, 50], [0, height - 3, 21]], BLUE), at: [0, 0, 0], wire: true },
  ]
}
