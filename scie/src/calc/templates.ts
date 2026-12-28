import { nb } from '#lib/ui'
import { PAIR, TALL, THIN, type Layout, type Piece } from './layout.ts'

export type Point = [x: number, y: number]
/**
 * Gabarits de traçage des deux trous en diagonale, en contreplaqué de 3 mm, au laser : un U qui s'emboîte au bout du chevron, avec un fond qui se retire.
 * Modèle 1 : poutres en largeur, vu de devant la table. Modèle 2 : poutres en profondeur, vu du côté droit.
 * Cotes d'un flanc : `s` le long du chevron, depuis le fond ; `c` en travers, depuis le dos du U.
 */
export const PLY = 3
/** Jeu en tout entre les deux flancs, pour que le chevron entre. */
export const EASE = 0.6
/** Ce qui dépasse derrière le fond. */
export const TAIL = 10
const ARM = 7
/** Largeurs de fente proposées, pour la mine du critérium. */
export const SLOTS = [0.8, 1, 1.2, 1.4]
export const SLOT = 1.2
/** Zone du laser de l'utilisateur. */
export const SHEET = { width: 400, height: 320 }

export interface Jig {
  model: 1 | 2
  on: 'poutre' | 'poteau'
  /** Du fond au bord ouvert : la taille du croisement le long du chevron. */
  length: number
  /** Hauteur d'un flanc. */
  cover: number
  /** Épaisseur du chevron entre les flancs. */
  between: number
  holes: Point[]
}
export const JIGS: Jig[] = ([1, 2] as const).flatMap((model) =>
  (['poutre', 'poteau'] as const).map((on): Jig => {
    const width = model === 1 ? THIN : TALL
    // vu de devant, la droite est +x ; vu du côté droit, la droite est −z
    const seen = PAIR[model === 1 ? 'largeur' : 'profondeur'].map(([side, up]): Point => [width / 2 + (model === 1 ? side : -side), TALL / 2 + up])
    // poutre : fond à gauche, dos dessus ; poteau : le même objet tourné d'un quart de tour, fond en haut, donc dos à droite (à gauche, il serait en miroir)
    return on === 'poutre'
      ? { model, on, length: width, cover: TALL, between: THIN, holes: seen.map(([u, v]) => [u, TALL - v]) }
      : { model, on, length: TALL, cover: width, between: model === 1 ? TALL : THIN, holes: seen.map(([u, v]) => [TALL - v, width - u]) }
  }),
)

const rect = (x: number, y: number, w: number, h: number): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
export const cross = ([x, y]: Point, slot: number): Point[] => {
  const [a, s] = [ARM, slot / 2]
  return [[-s, -a], [s, -a], [s, -s], [a, -s], [a, s], [s, s], [s, a], [-s, a], [-s, s], [-a, s], [-a, -s], [-s, -s]].map(([u, v]): Point => [x + u, y + v])
}
/** Tenons des flancs dans le dos, le long de `s`. */
const tabs = (j: Jig): [number, number][] => [[-6, 10], [j.length - 18, j.length - 2]]
export interface Shape {
  outline: Point[]
  holes: Point[][]
  dots: Point[]
}
/** Les pièces d'un gabarit. `front` : le flanc qui porte les ronds, à garder vers l'avant (1) ou vers la droite (2). */
export const partsOf = (j: Jig, slot = SLOT): { front: Shape; rear: Shape; back: Shape; stop: Shape } => {
  const [L, C, wide] = [j.length, j.cover, j.between + EASE]
  const outline: Point[] = [[-TAIL, 0]]
  for (const [a, b] of tabs(j)) outline.push([a, 0], [a, -PLY], [b, -PLY], [b, 0])
  outline.push([L, 0], [L, C], [-TAIL, C])
  const side = { outline, holes: [...j.holes.map((h) => cross(h, slot)), rect(-PLY - 0.1, 10, PLY + 0.1, C - 20)], dots: [] as Point[] }
  // ronds : dans le coin que la croix du bord ouvert laisse libre
  const near = j.holes.reduce((p, q) => (q[0] > p[0] ? q : p))
  const across = near[1] > C / 2 ? 7 : C - 7
  // dos : en travers de −PLY à wide + PLY, entaillé pour les tenons
  const [low, high] = [-PLY, wide + PLY]
  const back: Point[] = [[-TAIL, low]]
  for (const [a, b] of tabs(j)) back.push([a, low], [a, 0], [b, 0], [b, low])
  back.push([L, low], [L, high])
  for (const [a, b] of tabs(j).reverse()) back.push([b, high], [b, wide], [a, wide], [a, high])
  back.push([-TAIL, high])
  return {
    front: { ...side, dots: Array.from({ length: j.model }, (_, i): Point => [L - 14 + i * 7, across]) },
    rear: side,
    back: { outline: back, holes: [], dots: [] },
    // fond : traverse les deux flancs, et dépasse pour le tirer
    stop: { outline: rect(-PLY - 7, 10.2, wide + 2 * PLY + 14, C - 20.4), holes: [], dots: [] },
  }
}

/** Tous les gabarits sur une planche, à l'échelle 1 : découpe en noir, textes en bleu. */
export const templateSvg = (slot = SLOT): string => {
  const n = (v: number) => String(Math.round(v * 100) / 100)
  const path = (line: Point[]) => `M${line.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`
  const [cuts, words]: string[][] = [[], []]
  const [margin, gap] = [6, 4]
  const rows = (['front', 'rear', 'back', 'stop'] as const).map((k) => JIGS.map((j) => ({ shape: partsOf(j, slot)[k], word: `${j.model} ${j.on}`, note: k === 'front' ? (j.model === 1 ? 'AVANT' : 'DROITE') : k === 'stop' ? 'fond' : '' })))
  let y = margin
  let far = 0
  for (const row of rows) {
    let [x, tall] = [margin, 0]
    for (const { shape, word, note } of row) {
      const [us, vs] = [shape.outline.map((p) => p[0]), shape.outline.map((p) => p[1])]
      const [left, top] = [Math.min(...us), Math.min(...vs)]
      const move = ([u, v]: Point): Point => [x + u - left, y + v - top]
      cuts.push(`<path d="${[shape.outline, ...shape.holes].map((l) => path(l.map(move))).join('')}"/>`)
      for (const d of shape.dots) cuts.push(`<circle cx="${n(move(d)[0])}" cy="${n(move(d)[1])}" r="2"/>`)
      const at = move([Math.max(left + 14, 1.5), Math.max(...vs) - 2])
      words.push(`<text x="${n(at[0])}" y="${n(at[1])}" font-size="3.6">${`${word} ${note}`.trim()}</text>`)
      x += Math.max(...us) - left + gap
      tall = Math.max(tall, Math.max(...vs) - top)
    }
    far = Math.max(far, x)
    y += tall + gap
  }
  // essai : une fente par largeur
  const [ex, ey] = [far + 4, margin]
  cuts.push(`<path d="${path(rect(ex, ey, 34, 24))}${SLOTS.map((s, i) => path(rect(ex + 5 + i * 8 - s / 2, ey + 8, s, 12))).join('')}"/>`)
  SLOTS.forEach((s, i) => words.push(`<text x="${n(ex + 2.6 + i * 8)}" y="${n(ey + 6)}" font-size="3.6">${nb(s, 1)}</text>`))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET.width}mm" height="${SHEET.height}mm" viewBox="0 0 ${SHEET.width} ${SHEET.height}">
<g id="decoupe" fill="none" stroke="#000" stroke-width="0.2">
${cuts.join('\n')}
</g>
<g id="noms" fill="#1f5f99" font-family="sans-serif">
${words.join('\n')}
</g>
</svg>
`
}

/** Où va le croisement sur une pièce : du bout gauche d'une poutre, ou du bas d'un poteau, au bord du croisement. */
export interface Mark {
  piece: Piece
  jig: Jig
  at: number
}
export const marks = (l: Layout): Mark[] =>
  l.crossings.flatMap(({ beam, post, alongX }): Mark[] => {
    const of = (on: Jig['on']) => JIGS.find((j) => j.model === (alongX ? 1 : 2) && j.on === on)!
    // vu du côté droit, le bout gauche est celui de devant
    return [{ piece: beam, jig: of('poutre'), at: alongX ? post.from[0] - beam.from[0] : beam.to[2] - post.to[2] }, { piece: post, jig: of('poteau'), at: beam.from[1] - post.from[1] }]
  })
const longest = (p: Piece) => Math.max(...p.to.map((v, i) => v - p.from[i]))
/** Au bout : le gabarit s'emboîte, fond en place. Ailleurs : la distance du bout de référence au bord ouvert. */
export const place = (m: Mark): string => {
  const size = longest(m.piece)
  if (m.jig.on === 'poutre') return m.at === 0 ? 'bout gauche' : Math.abs(m.at + m.jig.length - size) < 0.01 ? 'bout droit' : `**${nb(m.at + m.jig.length)}**`
  return Math.abs(m.at + m.jig.length - size) < 0.01 ? 'bout du haut' : `**${nb(m.at)}**`
}
const COLS = ['gauche', 'milieu', 'droite']
const ROWS = ['Devant', 'Milieu', 'Arrière']
export const markTable = (l: Layout, on: Jig['on']): string => {
  const all = marks(l)
  const rows = new Map<string, { names: string[]; cells: string[] }>()
  for (const p of l.pieces.filter((q) => q.part === (on === 'poutre' ? 'poutres' : 'poteaux'))) {
    const mine = all.filter((m) => m.piece === p).sort((a, b) => a.at - b.at)
    const say = (model: number) => mine.filter((m) => m.jig.model === model).map(place).join(' · ') || '–'
    const i = l.posts.indexOf(p)
    const name = on === 'poutre' ? `${p.name} (${Math.round(longest(p))} mm)` : `${ROWS[Math.floor(i / 3)]}, ${COLS[i % 3]}`
    const cells = on === 'poutre' ? [String(mine[0].jig.model), say(mine[0].jig.model)] : [say(1), say(2)]
    const key = cells.join('|') + (on === 'poutre' ? name : '')
    const same = rows.get(key)
    if (same) same.names.push(name)
    else rows.set(key, { names: [name], cells })
  }
  const head = on === 'poutre' ? ['Poutre', 'Nombre', 'Gabarit', 'Où (mm)'] : ['Poteau', 'Gabarit 1 poteau (mm)', 'Gabarit 2 poteau (mm)']
  const lines = [...rows.values()].map((r) => (on === 'poutre' ? [r.names[0], r.names.length, `${r.cells[0]} poutre`, r.cells[1]] : [r.names.join('<br>'), ...r.cells]))
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...lines.map((r) => `| ${r.join(' | ')} |`)].join('\n')
}
