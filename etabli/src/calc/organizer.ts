/**
 * Rangement du tiroir, à la demande de l'utilisateur, d'après ses photos : un quadrillage de lattes à mi-bois au fond, et des boîtes à crans qui s'y emboîtent et s'empilent, une par sorte d'outils.
 * Contreplaqué de 3 mm, comme les boîtes à accrocher. La 3D et le plan laser sortent d'ici.
 */
import { BOX, outline, PLAN, type Edge, type Panel, type Point } from './boxes.ts'
import { packSheets } from './cuts.ts'
import type { Layout, P3 } from './layout.ts'

const T = BOX.wall
/** `pitch` : une case ; `cells` : cases en largeur et en profondeur ; `gap` : jour entre deux boîtes ; `low` : une boîte basse, la haute fait le double ; `foot` : largeur d'un pied ; `ease` : jeu des creux ; `grid` : hauteur des lattes ; `split` : les cases où une latte, plus longue que la feuille, est coupée. */
export const RACK = { pitch: 81, cells: [10, 6] as const, gap: 0.4, low: 42, foot: 14, ease: 0.3, grid: 12, split: [3, 6] }
/** Boîte : son nom, gravé dans le dos, côté intérieur, lisible tiroir ouvert ; cases en largeur et en profondeur, étages ; `at` : sa case, de gauche et de devant ; `on` : sur la couche du dessous ; `kg` : poids de ce qui va dedans, estimé. */
export interface Bin { id: string; name: string; what: string; wide: number; deep: number; floors: 1 | 2; at: [number, number]; kg: number; on?: boolean }
/** Une rangée de boîtes basses, de gauche à droite : [nom, dedans, kilos, largeur, profondeur]. */
const row = (z: number, on: boolean, list: [string, string, number, number?, number?][]): Bin[] => {
  let x = 0
  return list.map(([name, what, kg, wide = 1, deep = 1]): Bin => {
    const at: [number, number] = [x, z]
    x += wide
    return { id: `${on ? 'dessus' : 'dessous'}-${name}`, name, what, wide, deep, floors: 1, at, kg, on }
  })
}
/** Toute la visserie, sur deux couches, à la demande de l'utilisateur : ce qui est sur ses photos et ses tickets Leroy Merlin, et les restes de l'établi. Dessous, le long et le lourd ; dessus, ce qui sert souvent. */
export const BINS: Bin[] = [
  ...row(0, false, [
    ['5×120', 'SPAX T20', 0.8, 1, 2], ['5×100', 'SPAX T20', 0.9, 1, 2], ['6×100', 'SPAX tête plate', 0.9, 1, 2], ['4,5×70', 'SPAX Pozidriv', 0.7, 1, 2], ['4×60', 'SPAX', 0.7, 1, 2], ['4×50', 'SPAX Pozidriv', 0.6, 1, 2],
    ['Métal 6×70', 'Standers', 0.3, 1, 2], ['Spit Ø10', 'chevilles métal pour béton', 0.9, 1, 2], ['Hit M', 'chevilles à frapper Spit de 110', 0.5, 1, 2], ['Boulons M10', 'boulons et tiges courtes', 0.7, 1, 2],
  ]),
  ...row(2, false, [
    ['Chevilles 8×50', 'Standers, avec leurs vis', 1.3, 2, 2], ['Chevilles 6×40', 'Standers, avec leurs vis', 0.9, 2, 2], ['Duo 6×30', 'Fischer DuoPower', 0.3, 2, 2], ['Red Head', 'chevilles de 6 et 8, avec leurs vis', 0.8, 2, 2], ['Spit 8×50', 'chevilles à visser', 0.7, 2, 2],
  ]),
  ...row(4, false, [
    ['Pattes', 'pattes d’assemblage, 17 cm au plus', 0.8, 3], ['Lambris', 'clips et clous', 0.8, 2, 2], ['Placo', 'vis pour plaque de plâtre', 1.2, 2, 2], ['À frapper', 'chevilles à clou', 0.6, 2, 2], ['Rondelles larges', 'grandes rondelles', 0.4, 1, 2],
  ]),
  ...row(5, false, [['Équerres', 'petites équerres', 0.6, 3]]),
  ...row(0, true, [
    ['3×12', 'petites vis', 0.15], ['4×25', 'reste de l’établi', 0.2], ['4×35', 'SPAX', 0.3], ['4×40', 'reste de l’établi', 0.3], ['4,5×35', 'SPAX', 0.3], ['5×50', 'reste de l’établi', 0.35], ['5×60', 'reste de l’établi', 0.35], ['Écrous M8', 'reste de l’établi', 0.5], ['Rond. M8', 'reste de l’établi', 0.4], ['Freins M8', 'écrous frein', 0.3],
  ]),
  ...row(1, true, [
    ['Inserts', 'M8, à visser dans le bois', 0.2], ['Écrous M10', 'Standers', 0.2], ['Rond. M10', 'Standers', 0.1], ['Crochets', 'crochets', 0.15], ['Anneaux', 'anneaux blancs', 0.1], ['Embouts', 'embouts et porte-embouts', 0.3], ['Agrafes', 'pour les deux agrafeuses', 0.4], ['Clous', 'clous', 0.3], ['Vrac', 'le bol jaune', 0.3], ['Vrac 2', 'ce qui traîne', 0.3],
  ]),
  ...row(2, true, [
    ['Colliers nylon', '15 et 20 cm', 0.4, 3, 2], ['Boulons M8', 'M8 × 100, reste de l’établi', 0.9, 2, 2], ['Colliers de tuyau', 'pour tuyau de cuivre ou PVC', 0.5, 2, 2], ['Joints', 'joints de plomberie Comap', 0.2, 3, 2],
  ]),
]
/** Poids des boîtes et du quadrillage : peuplier à 450 kg/m³, sans compter les crans. Ajouté au contenu, il doit rester sous la charge du tiroir. */
export const load = (): { content: number; wood: number } => {
  const area = [...BINS.flatMap(binPlates), ...slats()].reduce((n, p) => n + p.wide * p.high, 0)
  return { content: BINS.reduce((n, b) => n + b.kg, 0), wood: area * T * 450e-9 }
}
/** Dedans d'une boîte : largeur, hauteur, profondeur. */
export const roomOf = (b: Pick<Bin, 'wide' | 'deep' | 'floors'>): P3 => [b.wide * RACK.pitch - RACK.gap - 2 * T, b.floors * RACK.low - T, b.deep * RACK.pitch - RACK.gap - 2 * T]
/** Jeu de clés plates Kenston, 8 clés de 6/7 à 20/22 lues sur l'étiquette ; longueurs, support et écart estimés sur sa photo. */
export const WRENCHES = { pitch: 15, sizes: [[20, 22, 245], [18, 19, 228], [16, 17, 208], [14, 15, 190], [12, 13, 174], [10, 11, 156], [8, 9, 140], [6, 7, 122]], holder: { wide: 132, high: 34, long: [110, 46] } }

const { pitch, gap, foot, ease } = RACK
const [X, Y, away]: P3[] = [[1, 0, 0], [0, 1, 0], [0, 0, -1]]
/** Arrondi d'un pied ou d'un creux, à la demande de l'utilisateur : `c` demi-largeur, `h` hauteur ; les points entre ses deux bouts, qui sont à zéro. */
const arc = (c: number, h: number): Point[] => {
  const r = (c * c + h * h) / (2 * h)
  return Array.from({ length: 11 }, (_, i): Point => {
    const x = -c * Math.cos((Math.PI * (i + 1)) / 12)
    return [x, Math.sqrt(r * r - x * x) - r + h]
  })
}
/** Le long d'un mur de `n` cases : ce qui change, à droite et à gauche du milieu de chaque case ; `round` : un arrondi part de là, vers le dedans s'il est positif, vers le dehors sinon. */
const along = (n: number, marks: [place: number, depth: number, round?: number][], first: number): Edge => {
  const path: Point[] = [[0, first]]
  let now = first
  for (let c = 0; c < n; c++) for (const [d, depth, round] of marks) {
    const s = c * pitch + pitch / 2 + d - gap / 2
    path.push([s, now], [s, depth])
    if (round) path.push(...arc(-d, Math.abs(round)).map(([x, y]): Point => [s - d + x, depth + Math.sign(round) * y]), [s - 2 * d, depth])
    now = depth
  }
  path.push([n * pitch - gap, now])
  return { keep: true, path }
}
const half = foot / 2
/** Bas d'un mur : il laisse passer les crans du dessous, et a un pied arrondi au milieu de chaque case. */
const footed = (n: number) => along(n, [[-3 * half, T], [-half, 0, -T], [half, T], [3 * half, 0]], 0)
/** Bord du dessous : l'inverse. */
const floorEdge = (n: number) => along(n, [[-3 * half, 0], [-half, T], [half, 0], [3 * half, T]], T)
/** Haut d'un mur : un creux arrondi au milieu de chaque case. */
const hollow = (n: number) => along(n, [[-half - ease, 0, T + ease]], 0)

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

const SPAN = RACK.cells.map((n) => n * pitch)
/** Une latte entière de `cells` cases, coupée par des queues d'aronde. `top` : ses entailles à mi-bois sont en haut. Longueur comptée depuis la première ligne. */
const slat = (top: boolean, cells: number): Point[][] => {
  const [g, end, cut] = [RACK.grid, T / 2, T / 2 + 0.05]
  const lap = g / 2 + 0.05
  /** Bord haut ou bas entre deux longueurs. */
  const edge = (a: number, b: number, upper: boolean): Point[] => {
    const cuts: [from: number, to: number, depth: number, round?: boolean][] = []
    for (let k = 0; k <= cells; k++) if (upper === top) cuts.push([k * pitch - cut, k * pitch + cut, lap])
    if (upper) for (let c = 0; c < cells; c++) cuts.push([(c + 0.5) * pitch - half - ease, (c + 0.5) * pitch + half + ease, T + ease, true])
    const y = (depth: number) => (upper ? g - depth : depth)
    const out: Point[] = [[a, y(0)]]
    for (const [p, q, depth, round] of cuts.sort((m, n) => m[0] - n[0])) if (q > a && p < b) out.push(...(round ? [[p, y(0)] as Point, ...arc((q - p) / 2, depth).map(([x, h]): Point => [(p + q) / 2 + x, y(h)]), [q, y(0)] as Point] : [[Math.max(a, p), y(0)], [Math.max(a, p), y(depth)], [Math.min(b, q), y(depth)], [Math.min(b, q), y(0)]] as Point[]))
    out.push([b, y(0)])
    // aux bouts, l'entaille est ouverte : pas de pointe sans épaisseur
    if (Math.abs(out[1][0] - a) < 1e-6 && out.length > 2) out.splice(0, 2)
    const n = out.length
    if (n > 2 && Math.abs(out[n - 2][0] - b) < 1e-6) out.splice(n - 2, 2)
    return out
  }
  const joints = RACK.split.map((k) => (k + 0.5) * pitch + 22).filter((s) => s < cells * pitch - 60)
  const tail = (s: number): Point[] => [[s, 3.5], [s + 8, 2.5], [s + 8, g - 2.5], [s, g - 3.5]]
  return [...joints, cells * pitch + end].map((b, i) => {
    const a = i ? joints[i - 1] : -end
    return [...edge(a, b, false), ...(i < joints.length ? tail(b) : []), ...edge(a, b, true).reverse(), ...(i ? tail(a).reverse() : [])]
  })
}
/** Lattes du quadrillage : une sur deux est retournée, les raccords ne sont pas en face. Origine : le coin de devant à gauche, sur le fond du tiroir. */
export const slats = (): Panel[] => [true, false].flatMap((top) =>
  Array.from({ length: RACK.cells[top ? 1 : 0] + 1 }, (_, k) => slat(top, RACK.cells[top ? 0 : 1]).map((ring, i): Panel => {
    const points = k % 2 ? ring.map(([a, b]): Point => [SPAN[top ? 0 : 1] - a, b]).reverse() : ring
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
  return { drawer, at: [(floor.from[0] + floor.to[0] - SPAN[0]) / 2, floor.to[1], floor.to[2] - T / 2 - 1], inside: { from: [floor.from[0], floor.to[1], floor.from[2]], to: [floor.to[0], sideTop, floor.to[2]] } }
}
/** Coin d'une boîte, depuis celui du quadrillage. */
export const binAt = (b: Bin): P3 => [b.at[0] * pitch + gap / 2, RACK.grid + (b.on ? RACK.low : 0), -(b.at[1] + b.deep) * pitch + gap / 2]

interface Cut extends Panel { mark: string; name?: string }
const marked = (b: Pick<Bin, 'wide' | 'deep' | 'floors'>, name: string, engraved = name): Cut[] => binPlates(b).map((p) => ({ ...p, mark: `${p.label}, ${name}`, name: p.label === 'Dos' ? engraved : undefined }))
/** Hauteur des lettres gravées dans le dos d'une boîte. */
export const letters = (name: string, wide: number): number => Math.min(11, (wide - 24) / (0.58 * name.length))
const TEST = { wide: 1, deep: 1, floors: 1 } as const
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
  return [...pack([...marked(TEST, 'essai'), ...marked(TEST, 'essai')]), ...pack([...BINS.flatMap((b) => marked(b, b.name)), ...slats().map((p) => ({ ...p, mark: p.label }))])]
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
    const size = p.name ? letters(p.name, p.wide) : 4
    names.push(`<text x="${r(cx)}" y="${r(cy + size * 0.35)}" font-size="${r(size)}" text-anchor="middle"${turned ? ` transform="rotate(90 ${r(cx)} ${r(cy)})"` : ''}>${p.name ?? p.mark}</text>`)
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
export const binTable = (): string => [false, true].map((on) => [`**${on ? 'Couche du dessus' : 'Couche du dessous'}**`, '', '| Boîte | Dedans | Largeur × profondeur (mm) |', '|---|---|---|', ...BINS.filter((b) => Boolean(b.on) === on).map((b) => { const [w, , d] = roomOf(b).map(Math.floor); return `| **${b.name}** | ${b.what} | ${w} × ${d} |` })].join('\n')).join('\n\n')
