import { PLATES, type Plate, type Point } from './plates.ts'

/** Zone de la machine de l'utilisateur, un laser Sculpfun E1 Pro (projet cnc) : un morceau par passage. `margin` : au bord ; `gap` : entre deux pièces (mm). */
export const SHEET = { width: 400, height: 320, margin: 4, gap: 4 } as const
/** Planche du commerce, coupée à la scie en deux bandes, puis chaque bande en deux morceaux. `kerf` : trait de scie prévu, au plus ; le sien fait 2. */
export const BOARD = { width: 800, height: 600, kerf: 3, tall: 320 } as const
const HALF = (BOARD.width - BOARD.kerf) / 2
const SHORT = BOARD.height - BOARD.kerf - BOARD.tall
/** Les quatre morceaux d'une planche, et leur place dessus. */
export const PIECES = [
  { letter: 'A', x: 0, y: 0, width: HALF, height: BOARD.tall },
  { letter: 'B', x: HALF + BOARD.kerf, y: 0, width: HALF, height: BOARD.tall },
  { letter: 'C', x: 0, y: BOARD.tall + BOARD.kerf, width: HALF, height: SHORT },
  { letter: 'D', x: HALF + BOARD.kerf, y: BOARD.tall + BOARD.kerf, width: HALF, height: SHORT },
] as const
/** Parties de la table, rangées ensemble autant que possible ; leur ordre et la couleur sur les plans. */
export const GROUPS = [
  { name: 'Plateau', color: '#cfe3f5', parts: ['table', 'anneau'] },
  { name: 'Butée', color: '#fbdcc0', parts: ['butee', 'aspiration', 'telephone', 'protecteur', 'presseurs', 'bras'] },
  { name: 'Caisson', color: '#d5ebcf', parts: ['caisson', 'zero', 'arret', 'pieds', 'crochets', 'ratelier', 'module-butee', 'boite', 'enrouleur'] },
  { name: 'Hauteur de la fraise', color: '#e6d6f0', parts: ['module-hauteur', 'chariot', 'collier'] },
] as const
export interface Placed {
  plate: Plate
  /** Rang dans `GROUPS`. */
  group: number
  /** Numéro de la planche, depuis 0, et du morceau, 0 à 3 (`PIECES`). */
  board: number
  piece: number
  /** Contours déjà posés sur le morceau, y vers le bas. */
  outline: Point[]
  slots: Point[][]
  round: [number, number, number][]
  /** Creux rond, sans traverser : centre, rayon. */
  sunk?: [number, number, number]
  x: number
  y: number
  width: number
  height: number
}
interface Rect { x: number; y: number; w: number; h: number }
interface Todo { plate: Plate; group: number; long: number; short: number }
interface Bin { short: boolean; free: Rect[]; list: { todo: Todo; at: Rect }[] }
const bounds = (line: Point[]) => {
  const [us, vs] = [line.map((p) => p[0]), line.map((p) => p[1])]
  return { u: Math.min(...us), v: Math.min(...vs), width: Math.max(...us) - Math.min(...us), height: Math.max(...vs) - Math.min(...vs) }
}
/** Places libres, les plus grandes possibles et qui se recouvrent, une fois `r` pris. */
const without = (free: Rect[], r: Rect): Rect[] => {
  const left = free.flatMap((f): Rect[] => {
    if (r.x >= f.x + f.w || r.x + r.w <= f.x || r.y >= f.y + f.h || r.y + r.h <= f.y) return [f]
    return [
      { ...f, w: r.x - f.x },
      { ...f, x: r.x + r.w, w: f.x + f.w - r.x - r.w },
      { ...f, h: r.y - f.y },
      { ...f, y: r.y + r.h, h: f.y + f.h - r.y - r.h },
    ].filter((q) => q.w > 0 && q.h > 0)
  })
  const within = (a: Rect, b: Rect) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h
  return left.filter((a, i) => !left.some((b, j) => i !== j && within(a, b) && (j < i || !within(b, a))))
}
/** Meilleure place pour une pièce, couchée ou debout : celle qui laisse le moins de vide sur un côté. */
const place = (t: Todo, bin: Bin): Rect | undefined => {
  let best: { waste: number; at: Rect } | undefined
  for (const f of bin.free) for (const [a, b] of [[t.long, t.short], [t.short, t.long]]) {
    const [w, h] = [a + SHEET.gap, b + SHEET.gap]
    const waste = Math.min(f.w - w, f.h - h)
    if (waste > -1e-6 && (!best || waste < best.waste)) best = { waste, at: { x: f.x, y: f.y, w, h } }
  }
  return best?.at
}
/** Remplit `count` planches ; null : elles ne suffisent pas. Une pièce va d'abord avec celles de sa partie, puis dans un morceau vide, puis où il reste de la place. */
const fill = (todo: Todo[], count: number): Bin[] | null => {
  const bin = (short: boolean): Bin => ({ short, list: [], free: [{ x: SHEET.margin, y: SHEET.margin, w: HALF - 2 * SHEET.margin + SHEET.gap, h: (short ? SHORT : BOARD.tall) - 2 * SHEET.margin + SHEET.gap }] })
  // les petits morceaux d'abord : les grands restent pour ce qui n'y entre pas
  const bins = [true, false].flatMap((short) => Array.from({ length: 2 * count }, () => bin(short)))
  for (const t of todo) {
    const found = [(b: Bin) => b.list.some((p) => p.todo.group === t.group), (b: Bin) => !b.list.length, () => true]
      .flatMap((wanted) => bins.filter(wanted))
      .map((b) => ({ b, at: place(t, b) }))
      .find((f) => f.at)
    if (!found?.at) return null
    found.b.free = without(found.b.free, found.at)
    found.b.list.push({ todo: t, at: found.at })
  }
  return bins
}
const permutations = (list: number[]): number[][] => (list.length < 2 ? [list] : list.flatMap((v, i) => permutations(list.filter((_, j) => j !== i)).map((rest) => [v, ...rest])))
const arrange = (): { pieces: Placed[]; count: number } => {
  const todo = PLATES.map((plate): Todo => {
    const { width, height } = bounds(plate.outline)
    const group = GROUPS.findIndex((g) => (g.parts as readonly string[]).includes(plate.part))
    if (group < 0) throw new Error(`${plate.label} : dans aucune partie de GROUPS`)
    const [long, short] = [Math.max(width, height), Math.min(width, height)]
    if (long > HALF - 2 * SHEET.margin || short > BOARD.tall - 2 * SHEET.margin) throw new Error(`${plate.label} : trop grande pour un morceau`)
    return { plate, group, long, short }
  })
  const ranks = permutations(GROUPS.map((_, i) => i))
  // plusieurs ordres essayés, des pièces et des parties, avant d'ajouter une planche : le premier qui tient est gardé
  const orders = ([(t) => t.short * 1000 + t.long, (t) => t.short * t.long, (t) => t.long * 1000 + t.short, (t) => t.long + t.short] as ((t: Todo) => number)[])
    .flatMap((size) => ranks.map((rank) => [...todo].sort((a, b) => rank[a.group] - rank[b.group] || size(b) - size(a))))
  const area = todo.reduce((sum, t) => sum + t.long * t.short, 0)
  let count = Math.max(1, Math.floor(area / (BOARD.width * BOARD.height)))
  let bins: Bin[] | null = null
  for (; !bins; count++) for (const order of orders) if ((bins ??= fill(order, count))) break
  count--
  // morceaux d'une même partie sur les mêmes planches : rangés par la partie qui y prend le plus de place
  const main = (b: Bin) => {
    const area = GROUPS.map((_, g) => b.list.reduce((sum, p) => sum + (p.todo.group === g ? p.at.w * p.at.h : 0), 0))
    return b.list.length ? area.indexOf(Math.max(...area)) : GROUPS.length
  }
  const pieces = [false, true].flatMap((short) => bins.filter((b) => b.short === short).sort((a, b) => main(a) - main(b)).flatMap((b, i) => b.list.map(({ todo: { plate, group }, at }): Placed => {
    const e = bounds(plate.outline)
    const { x, y } = at
    const [width, height] = [at.w - SHEET.gap, at.h - SHEET.gap]
    const turn = Math.abs(width - e.width) > 1e-6
    // quart de tour, jamais de miroir : une pièce de droite reste une pièce de droite
    const move = ([u, v]: Point): Point => (turn ? [x + (v - e.v), y + (u - e.u)] : [x + (u - e.u), y + (e.v + e.height - v)])
    return { plate, group, board: Math.floor(i / 2), piece: (i % 2) + (short ? 2 : 0), outline: plate.outline.map(move), slots: plate.slots.map((s) => s.map(move)), round: plate.round.map(([u, v, r]) => [...move([u, v]), r]), sunk: plate.sunk && [...move([plate.sunk[0], plate.sunk[1]]), plate.sunk[2]], x, y, width, height }
  })))
  return { pieces, count }
}
let done: ReturnType<typeof arrange> | undefined
/** Range toutes les pièces sur le moins de planches possible. Simple, pas optimal. */
export const layOut = () => (done ??= arrange())
/** Nom d'un morceau : « 3B », planche 3, morceau B. */
export const pieceName = (board: number, piece: number) => `${board + 1}${PIECES[piece].letter}`
const nb = (v: number) => String(Math.round(v * 100) / 100)
const path = (line: Point[]) => `M${line.map(([x, y]) => `${nb(x)} ${nb(y)}`).join('L')}Z`
const shape = (p: Placed) => `<path fill-rule="evenodd" d="${path(p.outline)}${p.slots.map(path).join('')}"/>${p.round.map(([x, y, r]) => `<circle cx="${nb(x)}" cy="${nb(y)}" r="${nb(r)}"/>`).join('')}${p.sunk ? `<path fill="none" stroke-dasharray="3 2" d="M${nb(p.sunk[0] - p.sunk[2])} ${nb(p.sunk[1])}a${p.sunk[2]} ${p.sunk[2]} 0 1 0 ${2 * p.sunk[2]} 0a${p.sunk[2]} ${p.sunk[2]} 0 1 0 ${-2 * p.sunk[2]} 0"/>` : ''}`
const label = (p: Placed) => {
  const size = Math.min(14, Math.max(4, (p.width - 6) / (p.plate.label.length * 0.55)))
  return `<text x="${nb(p.x + 4)}" y="${nb(p.y + p.height - 5)}" font-size="${nb(size)}">${p.plate.label}</text>`
}
const on = (board: number, piece: number) => layOut().pieces.filter((p) => p.board === board && p.piece === piece)
/** Vue d'une planche entière : les traits de scie en rouge, les pièces de chaque morceau, une couleur par partie. */
export const boardSvg = (board: number): string => {
  const { width: W, height: H, kerf, tall } = BOARD
  const parts = PIECES.map(({ x, y, height }, i) => `<g transform="translate(${x} ${y})">
<g stroke="#25211c" stroke-width="0.8">${on(board, i).map((p) => `<g fill="${GROUPS[p.group].color}"><title>${p.plate.label}</title>${shape(p).replaceAll('<circle', '<circle fill="#fff"')}</g>`).join('')}</g>
<g fill="#1f5f99" font-family="sans-serif" pointer-events="none">${on(board, i).map(label).join('')}</g>
<text x="${HALF - 8}" y="${height - 8}" text-anchor="end" font-size="24" font-weight="700" font-family="sans-serif" fill="#a3241b" pointer-events="none">${pieceName(board, i)}</text>
</g>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ${W + 2} ${H + 2}">
<rect width="${W}" height="${H}" fill="#fff" stroke="#25211c"/>
<g fill="#a3241b"><rect y="${tall}" width="${W}" height="${kerf}"/><rect x="${HALF}" width="${kerf}" height="${H}"/></g>
${parts.join('\n')}
</svg>`
}
