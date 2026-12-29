import * as THREE from 'three'
import { canvasTexture } from '#lib/three'
import { MILL } from './calc/layout.ts'
import { box, collect, paint, rod, sides, type Chunk, type Side, type XYZ } from './shapes.ts'

const M = {
  black: paint(0x2a2c2f, 0.45, 0.35), groove: paint(0x0c0d0e, 0.8), plate: paint(0x1d1f21, 0.5, 0.2), chain: paint(0x17181a, 0.7),
  steel: paint(0xc4c9cd, 0.3, 0.8), wood: paint(0xc79a6b, 0.85), hole: paint(0x5e4229, 0.9), board: paint(0x1f6b46, 0.6),
  blue: paint(0x2b8fd6, 0.5), red: paint(0xd0302a, 0.5), green: paint(0x35a551, 0.5), yellow: paint(0xf0d21c, 0.6),
}

/** Plaque vue de devant, contour en `x`, `y`, épaisse de `z0` à `z1`. */
const front = (points: Side[], z0: number, z1: number) => {
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(...p))), { depth: z1 - z0, bevelEnabled: false }), M.plate)
  mesh.position.z = z0
  return mesh
}
/** Plaque vue de côté, contour en `z`, `y`, épaisse de `x0` à `x1`. */
const side = (points: Side[], x0: number, x1: number) => {
  const mesh = front(points.map(([z, y]) => [-z, y]), 0, x1 - x0)
  mesh.rotation.y = Math.PI / 2
  mesh.position.set(x0, 0, 0)
  return mesh
}
/** Chaîne à câbles : un maillon tous les 14 mm, le long d'un U couché. `at` : d'un point du U, en long et en haut, à la machine ; `turn` : le sens long va vers soi, ou vers la droite. */
const chain = (a: number, b: number, end: number, y0: number, y1: number, across: number, deep: boolean) => {
  const r = (y1 - y0) / 2
  const [top, arc, low] = [Math.abs(end - a), Math.PI * r, Math.abs(end - b)]
  const way = Math.sign(end - a)
  const n = Math.round((top + arc + low) / 14)
  return Array.from({ length: n }, (_, i) => {
    const s = ((i + 0.5) * (top + arc + low)) / n
    const t = Math.min(Math.max((s - top) / r, 0), Math.PI)
    const [u, y] = s < top ? [a + way * s, y1] : s < top + arc ? [end + way * r * Math.sin(t), y0 + r + r * Math.cos(t)] : [end - way * (s - top - arc), y0]
    const link = box(M.chain, [-6, -5, -8], [6, 5, 8])
    const holder = new THREE.Group()
    link.rotation.z = -way * t
    holder.add(link)
    if (deep) holder.rotation.y = -Math.PI / 2
    holder.position.set(deep ? across : u, y, deep ? u : across)
    return holder
  })
}
/** Moteur NEMA 17 : corps noir, étiquette de couleur, axe `axis`. */
const motor = (label: THREE.Material, at: XYZ, axis: 0 | 1 | 2, long: number) => {
  const part = (m: THREE.Material, half: number, a: number, b: number) => {
    const [from, to]: XYZ[] = [[...at], [...at]]
    for (const k of [0, 1, 2]) [from[k], to[k]] = k === axis ? [at[k] + a, at[k] + b] : [at[k] - half, at[k] + half]
    return box(m, from, to)
  }
  return [part(M.plate, 21, 0, long * 0.25), part(label, 20.6, long * 0.25, long * 0.7), part(M.plate, 21, long * 0.7, long)]
}
const badge = () => {
  const map = canvasTexture(256, 96, (c) => {
    c.fillStyle = '#f4f4f4'
    c.textAlign = 'center'
    c.font = '700 44px system-ui, sans-serif'
    c.fillText('FoxAlien', 128, 86)
    c.font = '400 19px system-ui, sans-serif'
    c.fillText('Home', 128, 20)
    c.fillText('E-stop', 205, 20)
  })
  return new THREE.Mesh(new THREE.PlaneGeometry(76, 28.5), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6 }))
}

/**
 * Sa CNC à fraise, FoxAlien Masuter 4040, retrouvée dans ses commandes : tailles dehors du dessin du vendeur, le reste d'après ses photos. Portique un peu reculé, broche au milieu.
 * Origine : ce qui la porte, au milieu ; devant vers soi.
 */
export const createMill = (): Chunk[] => {
  const { out, add } = collect('CNC FoxAlien Masuter 4040')
  const [x, z, h] = [MILL.width / 2, MILL.depth / 2, MILL.height]
  const rail = 280 // milieu des rails de côté
  const g = -70 // portique, d'avant en arrière
  /** Profilé en aluminium noir et ses rainures, de deux côtés. */
  const beam = (from: XYZ, to: XYZ, axis: 0 | 2, slots: number[]) => [box(M.black, from, to), ...slots.flatMap((y) => [0, 1].map((k) => {
    const face = 2 - axis as 0 | 2
    const [a, b]: XYZ[] = [[...from], [...to]]
    ;[a[1], b[1]] = [y - 3, y + 3]
    ;[a[face], b[face]] = k ? [to[face], to[face] + 0.4] : [from[face] - 0.4, from[face]]
    return box(M.groove, a, b)
  }))]
  const bolt = (at: XYZ, dir: 0 | 2, way: number, r = 5) => rod(M.steel, r, at, at.map((v, k) => (k === dir ? v + way * 5 : v)) as XYZ)

  add('pieds', ...sides.flatMap((k) => sides.map((n) => rod(M.groove, 11, [k * 235, 0, n * 256], [k * 235, 16, n * 256], 13))))
  add('cadre', ...sides.flatMap((n) => beam([-rail - 10, 16, n * 266 - 10], [rail + 10, 56, n * 266 + 10], 0, [26, 46])), ...sides.flatMap((k) => beam([k * rail - 10, 58, -276], [k * rail + 10, 98, 276], 2, [68, 88])), box(M.black, [-20, 16, -256], [20, 34, 256]))
  // devant à gauche, la plaque des deux boutons ; aux trois autres coins, une équerre
  const corner: Side[] = [[195, 14], [292, 14], [292, 104], [270, 104], [262, 96], [256, 66], [246, 56], [201, 56], [195, 50]]
  const flip = (k: number): Side[] => (k > 0 ? corner : corner.map(([a, b]): Side => [-a, b]).reverse())
  const label = badge()
  label.position.set(-245, 52, 283)
  add('plaques des coins', front(flip(1), 276, 282), ...sides.map((k) => front(flip(k), -282, -276)), front([[-292, 14], [-198, 14], [-198, 88], [-204, 94], [-256, 94], [-264, 104], [-292, 104]], 276, 282),
    ...sides.flatMap((n) => sides.flatMap((k) => [[281, 28], [281, 66], [281, 90], [212, 28]].map(([a, b]) => bolt([k * a, b, n * 282], 2, n)))))
  add('boutons Home et E-stop', label, ...[-245, -222].map((a) => rod(M.groove, 5, [a, 72, 282], [a, 72, 290])))
  const spots = [-215, -150, -85, -20, 20, 85, 150, 215].flatMap((a) => [-210, -125, -42, 42, 125, 210].map((b) => rod(M.hole, 3.5, [a, 71, b], [a, 71.4, b])))
  add('table en MDF', ...sides.map((k) => box(M.wood, [k > 0 ? 0.6 : -252, 56, -250], [k > 0 ? 252 : -0.6, 71, 250])), ...spots)

  // ---- portique ----
  const cheek: Side[] = [[g - 48, 36], [g + 48, 36], [g + 48, 112], [g + 30, 128], [g + 30, 226], [g - 30, 226], [g - 30, 128], [g - 48, 112]]
  add('portique', ...sides.flatMap((k) => [
    side(cheek, k > 0 ? 297 : -303, k > 0 ? 303 : -297),
    ...sides.flatMap((n) => [47, 107].map((y) => rod(M.groove, 12, [k * 274, y, g + n * 34], [k * 286, y, g + n * 34]))),
    ...sides.flatMap((n) => [47, 107].map((y) => bolt([k * 303, y, g + n * 34], 0, k))),
    ...[166, 186, 206].map((y) => bolt([k * 303, y, g], 0, k, 4)),
    box(M.plate, [k * 283 - 13, 217, g - 18], [k * 283 + 13, 228, g + 18]),
  ]), ...beam([-297, 156, g - 10], [297, 216, g + 10], 0, [166, 186, 206]), box(M.groove, [-268, 216, g - 3], [268, 217.4, g + 3]))
  add('moteurs du portique', ...motor(M.blue, [303, 88, g], 0, x - 303), ...motor(M.green, [-303, 88, g], 0, -(x - 303)))

  // ---- chariot et broche : tiges rondes sur l'axe Z, d'après la photo ----
  const f = g + 10
  add('chariot', box(M.plate, [-46, 124, f + 6], [46, 262, f + 12]), box(M.plate, [-42, 130, g - 24], [42, 250, g - 18]), ...sides.flatMap((k) => [146, 226].map((y) => rod(M.groove, 12, [k * 32, y, g - 6], [k * 32, y, g + 6]))),
    box(M.plate, [-42, 124, f + 12], [42, 132, f + 62]), box(M.plate, [-42, 250, f + 12], [42, 258, f + 62]), ...sides.map((k) => rod(M.steel, 5, [k * 30, 132, f + 34], [k * 30, 250, f + 34])), rod(M.steel, 4, [0, 132, f + 30], [0, 250, f + 30]),
    ...sides.flatMap((k) => [140, 246].map((y) => bolt([k * 40, y, f + 12], 2, 1, 3.5))))
  add('moteurs du chariot', ...motor(M.red, [0, 258, f + 34], 1, h - 258), ...motor(M.yellow, [0, 224, g - 24], 2, -38))
  const c = f + 88
  add('broche', box(M.plate, [-42, 172, f + 20], [42, 198, f + 58]), box(M.plate, [-34, 172, f + 58], [34, 198, c + 32]), rod(M.steel, 25, [0, 198, c], [0, 234, c]), rod(M.groove, 21, [0, 234, c], [0, 239, c]), rod(M.steel, 5, [0, 239, c], [0, 246, c]),
    ...sides.map((k) => box(k > 0 ? M.red : M.blue, [k * 14 - 3, 239, c - 5], [k * 14 + 3, 256, c + 5])), rod(M.steel, 8, [0, 138, c], [0, 172, c]), rod(M.groove, 9.5, [0, 122, c], [0, 140, c]), rod(M.steel, 1.6, [0, 92, c], [0, 122, c]))

  // ---- câbles et commande ----
  add('chaînes à câbles', ...chain(g + 40, -40, 150, 34, 126, -322, true), ...chain(30, -60, 190, 196, 268, g - 40, false), box(M.plate, [-331, 26, -60], [-290, 30, 160]))
  add('carte de commande', box(M.board, [-150, 40, -291], [-30, 118, -288]), box(M.plate, [-156, 34, -z], [-24, 124, -297]), rod(M.groove, 21, [-70, 80, -z], [-70, 80, -z + 1]), box(M.red, [-150, 66, -z], [-138, 82, -z + 6]), ...[-140, -112, -84, -56].map((a) => box(M.steel, [a - 9, 118, -296], [a + 9, 128, -286])), ...sides.flatMap((k) => [44, 114].map((y) => rod(M.steel, 3, [-90 + k * 56, y, -297], [-90 + k * 56, y, -276]))))
  return out
}
