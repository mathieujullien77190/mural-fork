import { nb } from '../ui/format.ts'

/**
 * Gabarits de traçage en contreplaqué de 3 mm, au laser : un U qui s'emboîte au bout du chevron, avec un fond qui bute ; ou, pour le milieu d'une pièce, un étui fermé qui coulisse et se pose contre un trait.
 * Cotes d'un flanc : `s` le long du chevron, depuis le fond ; `c` en travers, depuis le dos du U. Sans dépendance.
 */
export type Point = [x: number, y: number]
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
/** Hauteur du texte gravé. */
export const TEXT = 5

export interface JigShape {
  name: string
  /** Étui fermé sur quatre côtés, pour un croisement au milieu de la pièce. */
  middle: boolean
  /** Du fond au bord ouvert. */
  length: number
  /** Hauteur d'un flanc. */
  cover: number
  /** Épaisseur du chevron entre les flancs. */
  between: number
  holes: Point[]
  /** Une croix aussi au milieu du fond, pour le trou dans le bout du chevron. */
  tip?: boolean
}
export interface Shape {
  outline: Point[]
  holes: Point[][]
}
export interface Side { lines: string[]; at: Point }
/** Textes gravés : chaque flanc, et ce qui suit le nom sur le dos. */
export interface JigWords { front: Side; rear: Side; back: string[] }

const rect = (x: number, y: number, w: number, h: number): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
export const cross = ([x, y]: Point, slot: number): Point[] => {
  const [a, s] = [ARM, slot / 2]
  return [[-s, -a], [s, -a], [s, -s], [a, -s], [a, s], [s, s], [s, a], [-s, a], [-s, s], [-a, s], [-a, -s], [-s, -s]].map(([u, v]): Point => [x + u, y + v])
}
/** Tenons des flancs dans le dos, le long de `s`. */
const tabs = (j: JigShape): [number, number][] => [j.middle ? [2, 18] : [-6, 10], ...(j.length > 110 ? [[j.length / 2 - 8, j.length / 2 + 8] as [number, number]] : []), [j.length - 18, j.length - 2]]
/** Les pièces d'un gabarit. */
export const partsOf = (j: JigShape, slot = SLOT): { front: Shape; rear: Shape; back: Shape; stop: Shape | null; base: Shape | null } => {
  const [L, C, wide] = [j.length, j.cover, j.between + EASE]
  const tail = j.middle ? 0 : TAIL
  const outline: Point[] = [[-tail, 0]]
  for (const [a, b] of tabs(j)) outline.push([a, 0], [a, -PLY], [b, -PLY], [b, 0])
  outline.push([L, 0])
  // étui fermé : des tenons aussi en bas, pour le quatrième côté
  const bottom = j.middle ? C + EASE : C
  outline.push([L, bottom])
  if (j.middle) for (const [a, b] of tabs(j).reverse()) outline.push([b, bottom], [b, bottom + PLY], [a, bottom + PLY], [a, bottom])
  outline.push([-tail, bottom])
  const side = { outline, holes: [...j.holes.map((h) => cross(h, slot)), ...(j.middle ? [] : [rect(-PLY - 0.1, 10, PLY + 0.1, C - 20)])] }
  // dos : en travers de −PLY à wide + PLY, entaillé pour les tenons
  const [low, high] = [-PLY, wide + PLY]
  const all = tabs(j)
  const back: Point[] = [[-tail, low]]
  for (const [a, b] of all) back.push([a, low], [a, 0], [b, 0], [b, low])
  back.push([L, low], [L, high])
  for (const [a, b] of [...all].reverse()) back.push([b, high], [b, wide], [a, wide], [a, high])
  back.push([-tail, high])
  return {
    front: side,
    rear: side,
    back: { outline: back, holes: [] },
    base: j.middle ? { outline: back, holes: [] } : null,
    // fond : traverse les deux flancs
    stop: j.middle ? null : { outline: rect(-PLY - 7, 10.2, wide + 2 * PLY + 14, C - 20.4), holes: j.tip ? [cross([wide / 2, C / 2], slot)] : [] },
  }
}

const n = (v: number) => String(Math.round(v * 100) / 100)
const path = (line: Point[]) => `M${line.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`
/** Une pièce à plat, vue de dehors, et ses textes gravés : milieu de la ligne de pied, et taille de la police. `side` : sa place dans le gabarit. */
export interface FlatPart {
  side: 'front' | 'rear' | 'back' | 'base' | 'stop' | 'test'
  shape: Shape
  words: { text: string; at: Point; size: number }[]
}
/** Les pièces d'un gabarit, prêtes à découper. */
export const flatParts = (j: JigShape, words: JigWords, slot = SLOT): FlatPart[] => {
  const p = partsOf(j, slot)
  // le flanc arrière se dessine retourné : son texte est aussi dehors
  const flip = (line: Point[]) => line.map(([u, v]): Point => [-u, v])
  const side = (k: 'front' | 'rear') => {
    const { lines, at } = words[k]
    return lines.map((text, i) => ({ text, at: [k === 'front' ? at[0] : -at[0], at[1] + (i - 0.5) * (TEXT + 1) + 1.5] as Point, size: TEXT }))
  }
  const middle = (s: Shape): Point => [0, 1].map((k) => (Math.min(...s.outline.map((q) => q[k])) + Math.max(...s.outline.map((q) => q[k]))) / 2) as Point
  const name = (s: Shape, text: string, more: string[] = [], shift = 0) => {
    const lines = [text, j.name.toUpperCase(), ...more]
    return lines.map((t, i) => ({ text: t, at: [middle(s)[0] + shift, middle(s)[1] + (i - (lines.length - 1) / 2) * (TEXT + 1.5) + 1.8] as Point, size: TEXT }))
  }
  return [
    { side: 'front', shape: p.front, words: side('front') },
    { side: 'rear', shape: { outline: flip(p.rear.outline), holes: p.rear.holes.map(flip) }, words: side('rear') },
    { side: 'back', shape: p.back, words: name(p.back, 'DOS', words.back) },
    ...(p.base ? [{ side: 'base' as const, shape: p.base, words: name(p.base, 'FACE') }] : []),
    // le texte à côté de la croix, s'il y en a une
    ...(p.stop ? [{ side: 'stop' as const, shape: p.stop, words: name(p.stop, 'FOND', [], j.tip ? -20 : 0) }] : []),
  ]
}
/** Essai : une fente par largeur. */
export const slotTest = (): FlatPart => ({ side: 'test', shape: { outline: rect(0, 0, 40, 26), holes: SLOTS.map((s, i) => rect(5 + i * 10 - s / 2, 10, s, 12)) }, words: SLOTS.map((s, i) => ({ text: nb(s, 1), at: [5 + i * 10, 7], size: 4 })) })
/** Les pièces rangées par rangées, sur autant de planches qu'il faut : de quoi écrire chaque plan. */
export const packJigs = (jigs: { jig: JigShape; words: JigWords }[], slot = SLOT): { cuts: string[]; words: string[] }[] => {
  const [margin, gap] = [6, 4]
  const items = [...jigs.flatMap(({ jig, words }) => flatParts(jig, words, slot)), slotTest()]
  const size = (it: FlatPart) => [0, 1].map((k) => Math.max(...it.shape.outline.map((p) => p[k])) - Math.min(...it.shape.outline.map((p) => p[k])))
  items.sort((a, b) => size(b)[1] - size(a)[1] || size(b)[0] - size(a)[0])
  const out: { cuts: string[]; words: string[]; y: number }[] = []
  const rows: { sheet: number; x: number; y: number; tall: number }[] = []
  for (const it of items) {
    const [w, h] = size(it)
    let row = rows.find((r) => r.tall >= h && r.x + w <= SHEET.width - margin)
    if (!row) {
      let sheet = out.findIndex((o) => o.y + h <= SHEET.height - margin)
      if (sheet < 0) sheet = out.push({ cuts: [], words: [], y: margin }) - 1
      rows.push((row = { sheet, x: margin, y: out[sheet].y, tall: h }))
      out[sheet].y += h + gap
    }
    const [left, top] = [0, 1].map((k) => Math.min(...it.shape.outline.map((p) => p[k])))
    const { x, y, sheet } = row
    const move = ([u, v]: Point): Point => [x + u - left, y + v - top]
    out[sheet].cuts.push(`<path d="${[it.shape.outline, ...it.shape.holes].map((l) => path(l.map(move))).join('')}"/>`)
    for (const t of it.words) out[sheet].words.push(`<text x="${n(move(t.at)[0])}" y="${n(move(t.at)[1])}" font-size="${t.size}">${t.text}</text>`)
    row.x += w + gap
  }
  return out
}
/** Plan d'une planche, à l'échelle 1 : découpe en noir, textes à graver en bleu. */
export const jigSvg = ({ cuts, words }: { cuts: string[]; words: string[] }): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET.width}mm" height="${SHEET.height}mm" viewBox="0 0 ${SHEET.width} ${SHEET.height}">
<g id="decoupe" fill="none" stroke="#000" stroke-width="0.2">
${cuts.join('\n')}
</g>
<g id="gravure" fill="#1f5f99" font-family="sans-serif" text-anchor="middle">
${words.join('\n')}
</g>
</svg>
`
