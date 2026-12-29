/**
 * Rangement du tiroir de droite, en haut, à la demande de l'utilisateur, d'après ses deux photos : un quadrillage de lattes à mi-bois au fond, et des boîtes à crans qui s'y emboîtent et s'empilent.
 * Contreplaqué de 3 mm, comme les boîtes à accrocher. La 3D et le plan laser sortent d'ici.
 */
import { BOX, outline, PLAN, type Edge, type Panel, type Point } from './boxes.ts'
import { packSheets } from './cuts.ts'
import type { Layout, P3 } from './layout.ts'

const T = BOX.wall
/** `pitch` : une case ; `cells` : cases du quadrillage dans chaque sens ; `gap` : jour entre deux boîtes ; `low` : une boîte basse, la haute fait le double ; `foot` : largeur d'un pied ; `ease` : jeu des creux ; `grid` : hauteur des lattes ; `split` : la case où une latte, plus longue que la feuille, est en deux. */
export const RACK = { pitch: 84, cells: 6, gap: 0.4, low: 42, foot: 14, ease: 0.3, grid: 12, split: 3 }
/** Boîte : cases en largeur et en profondeur, étages ; `at` : sa case, de gauche et de devant ; `on` : posée sur une boîte basse. */
export interface Bin { wide: number; deep: number; floors: 1 | 2; at: [number, number]; on?: boolean }
const grid = (n: number, m: number, at: [number, number]): [number, number][] => Array.from({ length: n * m }, (_, i) => [at[0] + (i % n), at[1] + Math.floor(i / n)])
export const BINS: Bin[] = [
  { wide: 2, deep: 4, floors: 2, at: [0, 0] },
  { wide: 2, deep: 2, floors: 1, at: [0, 4] },
  { wide: 2, deep: 2, floors: 1, at: [0, 4], on: true },
  { wide: 2, deep: 2, floors: 1, at: [2, 0] },
  ...grid(2, 2, [2, 0]).map((at): Bin => ({ wide: 1, deep: 1, floors: 1, at, on: true })),
  ...[[2, 2], [3, 2], [2, 4], [3, 4]].map(([x, z]): Bin => ({ wide: 1, deep: 2, floors: 2, at: [x, z] })),
  ...grid(2, 3, [4, 0]).map((at): Bin => ({ wide: 1, deep: 1, floors: 2, at })),
  { wide: 2, deep: 3, floors: 1, at: [4, 3] },
  { wide: 2, deep: 3, floors: 1, at: [4, 3], on: true },
]
export const binName = (b: Bin): string => `Boîte de ${b.wide} × ${b.deep}, ${b.floors === 2 ? 'haute' : 'basse'}`

const { pitch, gap, foot, ease } = RACK
const [X, Y, away]: P3[] = [[1, 0, 0], [0, 1, 0], [0, 0, -1]]
/** Le long d'un mur de `n` cases : ce qui change, à droite et à gauche du milieu de chaque case. */
const along = (n: number, marks: [number, number][], first: number): Edge => {
  const path: Point[] = [[0, first]]
  let now = first
  for (let c = 0; c < n; c++) for (const [d, depth] of marks) {
    const s = c * pitch + pitch / 2 + d - gap / 2
    path.push([s, now], [s, depth])
    now = depth
  }
  path.push([n * pitch - gap, now])
  return { keep: true, path }
}
const half = foot / 2
/** Bas d'un mur : il laisse passer les crans du dessous, et a un pied au milieu de chaque case. */
const footed = (n: number) => along(n, [[-3 * half, T], [-half, -T], [half, T], [3 * half, 0]], 0)
/** Bord du dessous : l'inverse. */
const floorEdge = (n: number) => along(n, [[-3 * half, 0], [-half, T], [half, 0], [3 * half, T]], T)
/** Haut d'un mur : un creux au milieu de chaque case. */
const hollow = (n: number) => along(n, [[-half - ease, T + ease], [half + ease, 0]], 0)

/** Planches d'une boîte. Origine : à gauche, sous les murs, à l'arrière ; les pieds descendent plus bas. */
export const binPlates = (b: Pick<Bin, 'wide' | 'deep' | 'floors'>): Panel[] => {
  const [w, d, h] = [b.wide * pitch - gap, b.deep * pitch - gap, b.floors * RACK.low]
  const make = (label: string, wide: number, high: number, edges: Parameters<typeof outline>[2], at: P3, u: P3, v: P3): Panel => ({ label, wide, high, outline: outline(wide, high, edges), at, u, v })
  const [up, down] = [{ keep: true, open: h }, { keep: false, open: h }]
  const front = { left: up, right: up, bottom: footed(b.wide), top: hollow(b.wide) }
  const side = { left: down, right: down, bottom: footed(b.deep), top: hollow(b.deep) }
  return [
    make('Dos', w, h, front, [0, 0, 0], X, Y),
    make('Devant', w, h, front, [0, 0, d - T], X, Y),
    make('Côté', d, h, side, [0, 0, d], away, Y),
    make('Côté', d, h, side, [w - T, 0, d], away, Y),
    make('Dessous', w, d, { left: floorEdge(b.deep), right: floorEdge(b.deep), bottom: floorEdge(b.wide), top: floorEdge(b.wide) }, [0, 0, d], X, away),
  ]
}

const SPAN = RACK.cells * pitch
/** Une latte entière, coupée en deux par une queue d'aronde. `top` : ses entailles à mi-bois sont en haut. Longueur comptée depuis la première ligne. */
const slat = (top: boolean): [Point[], Point[]] => {
  const [g, end, cut] = [RACK.grid, T / 2, T / 2 + 0.05]
  const lap = g / 2 + 0.05
  /** Bord haut ou bas entre deux longueurs. */
  const edge = (a: number, b: number, upper: boolean): Point[] => {
    const cuts: [number, number, number][] = []
    for (let k = 0; k <= RACK.cells; k++) if (upper === top) cuts.push([k * pitch - cut, k * pitch + cut, lap])
    if (upper) for (let c = 0; c < RACK.cells; c++) cuts.push([(c + 0.5) * pitch - half - ease, (c + 0.5) * pitch + half + ease, T + ease])
    const y = (depth: number) => (upper ? g - depth : depth)
    const out: Point[] = [[a, y(0)]]
    for (const [p, q, depth] of cuts.sort((m, n) => m[0] - n[0])) if (q > a && p < b) out.push([Math.max(a, p), y(0)], [Math.max(a, p), y(depth)], [Math.min(b, q), y(depth)], [Math.min(b, q), y(0)])
    out.push([b, y(0)])
    // aux bouts, l'entaille est ouverte : pas de pointe sans épaisseur
    if (Math.abs(out[1][0] - a) < 1e-6 && out.length > 2) out.splice(0, 2)
    const n = out.length
    if (n > 2 && Math.abs(out[n - 2][0] - b) < 1e-6) out.splice(n - 2, 2)
    return out
  }
  const s = (RACK.split + 0.5) * pitch + 22
  const tail: Point[] = [[s, 3.5], [s + 8, 2.5], [s + 8, g - 2.5], [s, g - 3.5]]
  return [
    [...edge(-end, s, false), ...tail, ...edge(-end, s, true).reverse()],
    [...edge(s, SPAN + end, false), ...edge(s, SPAN + end, true).reverse(), ...[...tail].reverse()],
  ]
}
/** Lattes du quadrillage : une sur deux est retournée, les raccords ne sont pas en face. Origine : le coin de devant à gauche, sur le fond du tiroir. */
export const slats = (): Panel[] => [true, false].flatMap((top) =>
  Array.from({ length: RACK.cells + 1 }, (_, k) => slat(top).map((ring, i): Panel => {
    const points = k % 2 ? ring.map(([a, b]): Point => [SPAN - a, b]).reverse() : ring
    const xs = points.map((p) => p[0])
    return {
      label: `Latte ${top ? 'A' : 'B'}${i + 1}`, wide: Math.max(...xs) - Math.min(...xs), high: RACK.grid, outline: points,
      at: top ? [0, 0, -k * pitch - T / 2] : [k * pitch - T / 2, 0, 0], u: top ? X : away, v: Y,
    }
  })).flat())

/** Où va le rangement : le tiroir, et le coin de devant à gauche du quadrillage, sur son dessous. */
export const rackPlace = (l: Layout): { drawer: number; at: P3; inside: { from: P3; to: P3 } } => {
  const drawer = l.chests.length - 1
  const { box } = l.chests[drawer]
  const floor = box.find((k) => k.what === 'Tiroir, dessous')!
  const sideTop = box.find((k) => k.what === 'Tiroir, côté')!.to[1]
  return { drawer, at: [(floor.from[0] + floor.to[0] - SPAN) / 2, floor.to[1], floor.to[2] - T / 2 - 1], inside: { from: [floor.from[0], floor.to[1], floor.from[2]], to: [floor.to[0], sideTop, floor.to[2]] } }
}
/** Coin d'une boîte, depuis celui du quadrillage. */
export const binAt = (b: Bin): P3 => [b.at[0] * pitch + gap / 2, RACK.grid + (b.on ? RACK.low : 0), -(b.at[1] + b.deep) * pitch + gap / 2]

/** Tailles différentes, et combien de chacune. */
export const binKinds = (): { bin: Bin; count: number }[] => {
  const kinds = new Map<string, { bin: Bin; count: number }>()
  for (const bin of BINS) {
    const known = kinds.get(binName(bin))
    if (known) known.count++
    else kinds.set(binName(bin), { bin, count: 1 })
  }
  return [...kinds.values()]
}
interface Cut extends Panel { mark: string }
const TEST: Bin = { wide: 1, deep: 1, floors: 1, at: [0, 0] }
const marked = (b: Bin): Cut[] => binPlates(b).map((p) => ({ ...p, mark: `${b.wide}×${b.deep}${b.floors === 2 ? ' haute' : ''} ${p.label}` }))
/** D'abord une feuille d'essai, deux petites boîtes à empiler ; puis tout le tiroir. */
export const rackSheets = (): { plate: Cut; x: number; y: number; turned: boolean }[][] => {
  const pack = (list: Cut[]) => {
    const size = (p: Cut) => {
      const [xs, ys] = [0, 1].map((k) => p.outline.map((q) => q[k]))
      return { long: Math.max(...xs) - Math.min(...xs), wide: Math.max(...ys) - Math.min(...ys) }
    }
    const room = { length: PLAN.width - 2 * PLAN.margin, width: PLAN.height - 2 * PLAN.margin }
    return packSheets(list.map((p, i) => ({ name: String(i), ...size(p) })), room, 3, 60).map((s) => s.map((c) => ({ plate: list[Number(c.name)], x: c.x + PLAN.margin, y: c.y + PLAN.margin, turned: Math.abs(c.w - c.long) > 0.01 })))
  }
  return [...pack([...marked(TEST), ...marked(TEST)]), ...pack([...BINS.flatMap(marked), ...slats().map((p) => ({ ...p, mark: p.label }))])]
}
const r = (v: number) => String(Math.round(v * 1000) / 1000)
export const rackSvg = (sheet: ReturnType<typeof rackSheets>[number]): string => {
  const [cuts, names]: string[][] = [[], []]
  for (const { plate: p, x, y, turned } of sheet) {
    const [left, top] = [Math.min(...p.outline.map((q) => q[0])), Math.max(...p.outline.map((q) => q[1]))]
    const [wide, high] = [Math.max(...p.outline.map((q) => q[0])) - left, top - Math.min(...p.outline.map((q) => q[1]))]
    const put = ([a, b]: Point): Point => (turned ? [x + b - top + high, y + a - left] : [x + a - left, y + top - b])
    cuts.push(`<path d="M${p.outline.map((q) => put(q).map(r).join(' ')).join('L')}Z"/>`)
    const [cx, cy] = turned ? [x + high / 2, y + wide / 2] : [x + wide / 2, y + high / 2]
    // une latte n'a de la place que sous ses creux
    const text = `<text x="${r(cx)}" y="${r(cy + 1.4)}" font-size="4" text-anchor="middle"${turned ? ` transform="rotate(90 ${r(cx)} ${r(cy)})"` : ''}>${p.mark}</text>`
    names.push(text)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PLAN.width}mm" height="${PLAN.height}mm" viewBox="0 0 ${PLAN.width} ${PLAN.height}">
<g id="decoupe" fill="none" stroke="#000" stroke-width="0.3">
${cuts.join('\n')}
</g>
<g id="noms" fill="#1f5f99" font-family="sans-serif">
${names.join('\n')}
</g>
</svg>
`
}
export const binTable = (): string => ['| Boîte | Nombre | Dedans (mm) |', '|---|---|---|', ...binKinds().map(({ bin: b, count }) => `| ${b.wide} × ${b.deep}, ${b.floors === 2 ? 'haute' : 'basse'} | **${count}** | ${[b.wide, b.deep].map((n) => Math.floor(n * pitch - gap - 2 * T)).join(' × ')} × ${b.floors * RACK.low - T} |`), `| **Total** | **${BINS.length}** | |`].join('\n')
