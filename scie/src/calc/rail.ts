import type { Point } from './plates.ts'

/**
 * Vraie coupe du rail : profilé VEVOR 2040 en T, cotes du dessin du vendeur (Amazon B0F47PSJFT, lu le 28 décembre 2026).
 * Les départs des pans coupés n'y sont pas cotés : relevés sur le dessin.
 */
export const PROFILE = {
  name: 'VEVOR 2040 en T',
  link: 'https://www.amazon.fr/dp/B0F47PSJFT',
  /** Barres d'un lot, leur longueur, prix du lot. */
  pack: 5, bar: 1200, price: 59.9,
  /** kg par mètre : 4,73 kg pour cinq barres. */
  weight: 4.73 / 6,
  /** Entrée de la fente entre ses lèvres, et profondeur. */
  slot: 6.4, deep: 6.15,
  /** Trous au centre : se taraudent en M5. */
  bore: 4.2,
} as const
/** Une fente : [de côté, en profondeur], d'une lèvre à l'autre. */
const HALF: Point[] = [[3.8, 0], [3.8, 0.55], [3.2, 0.55], [3.2, 1.75], [5.5, 1.75], [5.5, 3.5], [2.95, PROFILE.deep]]
const SLOT: Point[] = [...HALF.map(([s, d]): Point => [-s, d]), ...[...HALF].reverse()]
/** Contour, debout : 20 de large, 40 de haut, centré. */
export const SECTION: Point[] = (() => {
  const out: Point[] = []
  /** Un côté : son coin de départ, son sens, vers le dedans, le milieu de ses fentes. */
  const side = ([x, y]: Point, [tx, ty]: Point, [nx, ny]: Point, slots: number[]) => {
    const at = (s: number, d: number): Point => [x + tx * s + nx * d, y + ty * s + ny * d]
    // arrondi de 1,5 mm au coin
    for (const a of [0, 22.5, 45, 67.5, 90]) out.push(at(1.5 - 1.5 * Math.cos((a * Math.PI) / 180), 1.5 - 1.5 * Math.sin((a * Math.PI) / 180)))
    for (const c of slots) for (const [s, d] of SLOT) out.push(at(c + s, d))
  }
  side([-10, -20], [1, 0], [0, 1], [10])
  side([10, -20], [0, 1], [-1, 0], [10, 30])
  side([10, 20], [-1, 0], [0, -1], [10])
  side([-10, 20], [0, -1], [1, 0], [10, 30])
  return out
})()
const circle = (v: number): Point[] => Array.from({ length: 24 }, (_, i) => [(PROFILE.bore / 2) * Math.cos((i * Math.PI) / 12), v + (PROFILE.bore / 2) * Math.sin((i * Math.PI) / 12)])
/** Les deux trous, et la chambre du milieu. */
export const HOLES: Point[][] = [circle(-10), circle(10), [[8.25, -2.8], [8.25, 2.8], [6.1, 2.8], [3, 6.15], [-3, 6.15], [-6.1, 2.8], [-8.25, 2.8], [-8.25, -2.8], [-6.1, -2.8], [-3, -6.15], [3, -6.15], [6.1, -2.8]]]
/** Aire et inertie autour de l'axe couché : le rail, debout, plie dans ce sens. */
const measure = (line: Point[]) => {
  let [area, inertia] = [0, 0]
  line.forEach(([x, y], i) => {
    const [u, v] = line[(i + 1) % line.length]
    const c = x * v - u * y
    area += c / 2
    inertia += (c * (y * y + y * v + v * v)) / 12
  })
  return { area: Math.abs(area), inertia: Math.abs(inertia) }
}
const [full, ...empty] = [SECTION, ...HOLES].map(measure)
export const AREA = empty.reduce((a, h) => a - h.area, full.area)
export const INERTIA = empty.reduce((a, h) => a - h.inertia, full.inertia)
