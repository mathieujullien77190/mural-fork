import type { P3 } from './layout.ts'

export type Point = [x: number, y: number]
/** Une planche fine du guide, découpée au laser. Contour dans le plan des deux autres axes, dans cet ordre : (z, y) si elle est épaisse en x, (x, z) en y, (x, y) en z. */
export interface Plate {
  axis: 0 | 1 | 2
  outline: Point[]
  holes: Point[][]
}
/** Un détail d'un bord : ses points [place le long du bord, vers le dehors], places croissantes. */
export type Detail = Point[]
/** Tenon si `h` est positif, entaille s'il est négatif. */
export const tab = (a: number, b: number, h: number): Detail => [[a, 0], [a, h], [b, h], [b, 0]]
/** Entaille en croix : une vis M3 qui se prend dans un écrou glissé dans l'épaisseur. */
export const nutSlot = (c: number): Detail => {
  const half: Point[] = [[-1.6, 0], [-1.6, -5], [-2.85, -5], [-2.85, -7.6], [-1.6, -7.6], [-1.6, -12]]
  return [...half, ...half.map(([s, d]): Point => [-s, d]).reverse()].map(([s, d]): Point => [c + s, d])
}
export const outline = (u0: number, u1: number, v0: number, v1: number, edges: { low?: Detail[]; right?: Detail[]; high?: Detail[]; left?: Detail[] } = {}): Point[] => {
  const line = (list: Detail[] = []) => list.flat()
  return [
    [u0, v0], ...line(edges.low).map(([s, d]): Point => [s, v0 - d]),
    [u1, v0], ...line(edges.right).map(([s, d]): Point => [u1 + d, s]),
    [u1, v1], ...line(edges.high).reverse().map(([s, d]): Point => [s, v1 + d]),
    [u0, v1], ...line(edges.left).reverse().map(([s, d]): Point => [u0 - d, s]),
  ]
}
export const circle = (u: number, v: number, r: number): Point[] => Array.from({ length: 24 }, (_, i) => [u + r * Math.cos((i * Math.PI) / 12), v + r * Math.sin((i * Math.PI) / 12)])
export const rect = (u0: number, u1: number, v0: number, v1: number): Point[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
export const spanOf = (line: Point[]): [Point, Point] => [[Math.min(...line.map((p) => p[0])), Math.min(...line.map((p) => p[1]))], [Math.max(...line.map((p) => p[0])), Math.max(...line.map((p) => p[1]))]]
/** La boîte d'une planche, tenons compris. */
export const boxOf = ({ axis, outline: line }: Plate, from: number, to: number): [P3, P3] => {
  const [[a, b], [c, d]] = spanOf(line)
  if (axis === 0) return [[from, b, a], [to, d, c]]
  if (axis === 1) return [[a, from, b], [c, to, d]]
  return [[a, b, from], [c, d, to]]
}
