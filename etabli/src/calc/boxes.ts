/** Petites boîtes en contreplaqué de 3 mm à crans, accrochées sur le bord du fond comme les lampes, à la demande de l'utilisateur. Une seule pour l'instant, à crayons. La 3D et le plan laser sortent d'ici. */
import { BACK, PANEL, type P3 } from './layout.ts'

export type Point = [number, number]
/** `wall` : épaisseur du contreplaqué ; `play` : jeu du crochet sur le fond ; `lip` : ce qui descend derrière ; `finger` : largeur d'un cran, à peu près. */
export const BOX = { wall: 3, play: 1, lip: 43, finger: 12 }
/** `x` : son milieu sur l'établi ; tailles dehors ; `high` : la boîte ; `bottom` : son dessous, au-dessus des tables. */
export interface Tray { id: string; label: string; x: number; wide: number; deep: number; high: number; bottom: number }
export const TRAYS: Tray[] = [
  { id: 'crayons', label: 'Boîte à crayons', x: -930, wide: 90, deep: 60, high: 90, bottom: 210 },
]
/** Crayons dans leur boîte, pour montrer : posés au fond en `foot`, appuyés au ras du haut en `rim` (x, z depuis son coin). */
export const PENCIL = { long: 175, radius: 3.6 }
export const PENCILS: { foot: Point; rim: Point; color: number }[] = [
  { foot: [30, 20], rim: [9, 12], color: 0xe3b21c },
  { foot: [40, 40], rim: [24, 50], color: 0xc0392b },
  { foot: [48, 16], rim: [45, 14], color: 0x2f6fb0 },
  { foot: [56, 36], rim: [80, 48], color: 0x2e8b57 },
  { foot: [66, 22], rim: [81, 14], color: 0x26282b },
]
/** Haut du fond. */
const RIM = BACK.height - BACK.below

/** Un bord à crans : `keep`, il garde le premier et le dernier ; `open` : le joint s'arrête là, au bout du bord ou avant, sans coin en face ; `path` : le bord tout tracé, place et retrait, à la place des crans réguliers. */
export interface Edge { keep: boolean; open?: number; path?: Point[] }
type Edges = Partial<Record<'left' | 'right' | 'bottom' | 'top', Edge>>
/** Contour d'une planche ; le même découpage des deux côtés d'un joint, donc les crans s'emboîtent. */
export const outline = (w: number, h: number, edges: Edges): Point[] => {
  const T = BOX.wall
  /** Le long d'un bord : où ça change, et de combien le bord rentre. */
  const steps = (long: number, e?: Edge): Point[] => {
    if (!e) return [[0, 0], [long, 0]]
    if (e.path) return e.path
    const [a, b] = [T, e.open ?? long - T]
    const n = Math.max(3, 2 * Math.floor((b - a) / BOX.finger / 2) + 1)
    const out: Point[] = []
    for (let i = 0; i < n; i++) {
      const depth = (i % 2 === 0) === e.keep ? 0 : T
      out.push([i ? a + ((b - a) * i) / n : 0, depth], [i < n - 1 ? a + ((b - a) * (i + 1)) / n : (e.open ?? long), depth])
    }
    if (e.open !== undefined && e.open < long) out.push([e.open, 0], [long, 0])
    return out
  }
  const [bottom, right, top, left] = [steps(w, edges.bottom), steps(h, edges.right), steps(w, edges.top), steps(h, edges.left)]
  const first = (s: Point[]) => s[0][1]
  const last = (s: Point[]) => s[s.length - 1][1]
  const ring: Point[] = [
    [first(left), first(bottom)], ...bottom.slice(1, -1).map(([x, d]): Point => [x, d]),
    [w - first(right), last(bottom)], ...right.slice(1, -1).map(([y, d]): Point => [w - d, y]),
    [w - last(right), h - last(top)], ...top.slice(1, -1).reverse().map(([x, d]): Point => [x, h - d]),
    [last(left), h - first(top)], ...left.slice(1, -1).reverse().map(([y, d]): Point => [d, y]),
  ]
  return ring.filter((p, i) => Math.hypot(p[0] - ring[(i + 1) % ring.length][0], p[1] - ring[(i + 1) % ring.length][1]) > 1e-6)
}

/** Une planche : son plan, puis où elle va : `at` le coin, `u` et `v` ses deux sens ; l'épaisseur part vers u × v. */
export interface Panel { label: string; wide: number; high: number; outline: Point[]; at: P3; u: P3; v: P3 }
export interface Plate extends Panel { tray: Tray }
export const platesOf = (t: Tray): Plate[] => {
  const T = BOX.wall
  const { wide: w, deep: d, high: h } = t
  const [tall, over] = [RIM + T - t.bottom, 2 * T + PANEL + BOX.play]
  const [X, Y]: P3[] = [[1, 0, 0], [0, 1, 0]]
  const away: P3 = [0, 0, -1]
  const make = (label: string, wide: number, high: number, edges: Edges, at: P3, u: P3, v: P3): Plate => ({ tray: t, label, wide, high, outline: outline(wide, high, edges), at, u, v })
  const [up, down] = [{ keep: true, open: h }, { keep: false, open: h }]
  return [
    make('Dos', w, tall, { left: up, right: up, bottom: { keep: true }, top: { keep: true } }, [0, 0, 0], X, Y),
    make('Devant', w, h, { left: up, right: up, bottom: { keep: true } }, [0, 0, d - T], X, Y),
    make('Côté gauche', d, h, { left: down, right: down, bottom: { keep: true } }, [0, 0, d], away, Y),
    make('Côté droit', d, h, { left: down, right: down, bottom: { keep: true } }, [w - T, 0, d], away, Y),
    make('Dessous', w, d, { left: { keep: false }, right: { keep: false }, bottom: { keep: false }, top: { keep: false } }, [0, 0, d], X, away),
    make('Crochet, dessus', w, over, { bottom: { keep: false }, top: { keep: false } }, [0, tall - T, T], X, away),
    make('Crochet, derrière', w, BOX.lip, { top: { keep: true } }, [0, tall - BOX.lip, T - over], X, Y),
  ]
}
/** Coin de la boîte dans l'établi : à gauche, en bas, contre le devant du fond. */
export const cornerOf = (t: Tray, depth: number): P3 => [t.x - t.wide / 2, t.bottom, -depth]

/** Feuille du plan, à la taille de la machine laser. */
export const PLAN = { width: 400, height: 320, margin: 5, gap: 5 }
export const layOut = () => {
  let [x, y, row] = [PLAN.margin, PLAN.margin, 0]
  return TRAYS.flatMap(platesOf).sort((a, b) => b.high - a.high).map((plate) => {
    if (x + plate.wide > PLAN.width - PLAN.margin) [x, y, row] = [PLAN.margin, y + row + PLAN.gap, 0]
    const at = { plate, x, y }
    x += plate.wide + PLAN.gap
    row = Math.max(row, plate.high)
    return at
  })
}
const r = (v: number) => String(Math.round(v * 1000) / 1000)
export const boxesSvg = (): string => {
  const all = layOut()
  const ring = (points: Point[], x: number, y: number, high: number) => `M${points.map(([a, b]) => `${r(x + a)} ${r(y + high - b)}`).join('L')}Z`
  const paths = all.map(({ plate: p, x, y }) => `<path d="${ring(p.outline, x, y, p.high)}"/>`)
  const names = all.map(({ plate: p, x, y }) => `<text x="${r(x + p.wide / 2)}" y="${r(y + p.high / 2 + 1.5)}" font-size="4" text-anchor="middle">${p.label}</text>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PLAN.width}mm" height="${PLAN.height}mm" viewBox="0 0 ${PLAN.width} ${PLAN.height}">
<g id="decoupe" fill="none" stroke="#000" stroke-width="0.3">
${paths.join('\n')}
</g>
<g id="noms" fill="#1f5f99" font-family="sans-serif">
${names.join('\n')}
</g>
</svg>
`
}
