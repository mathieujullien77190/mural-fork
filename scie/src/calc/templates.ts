import { nb } from '#lib/ui'
import { layout, PAIR, START, TALL, THIN, type Layout, type P3, type Piece } from './layout.ts'

export type Point = [x: number, y: number]
/**
 * Gabarits de traçage des deux trous d'un croisement, en contreplaqué de 3 mm, au laser : un U qui s'emboîte au bout du chevron, avec un fond qui bute ; ou, pour le milieu d'une pièce, un étui fermé qui coulisse et se pose contre un trait.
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
  name: string
  model: 1 | 2
  on: 'poutre' | 'poteau'
  /** Étui fermé sur quatre côtés, pour un croisement au milieu de la pièce. */
  middle: boolean
  /** Du fond au croisement : plus pour un gabarit long. */
  offset: number
  /** Du fond au bord ouvert. */
  length: number
  /** Hauteur d'un flanc. */
  cover: number
  /** Épaisseur du chevron entre les flancs. */
  between: number
  holes: Point[]
}
const jig = (model: 1 | 2, on: Jig['on'], offset: number, middle = false): Jig => {
  const width = model === 1 ? THIN : TALL
  // vu de devant, la droite est +x ; vu du côté droit, la droite est −z
  const seen = PAIR[model === 1 ? 'largeur' : 'profondeur'].map(([side, up]): Point => [width / 2 + (model === 1 ? side : -side), TALL / 2 + up])
  const name = `${model} ${on}${offset > 0 ? ` +${offset}` : ''}${middle ? ' milieu' : ''}`
  // poutre : fond à gauche, dos dessus ; poteau : le même objet tourné d'un quart de tour, fond en haut, donc dos à droite (à gauche, il serait en miroir)
  return on === 'poutre'
    ? { name, model, on, middle, offset, length: offset + width, cover: TALL, between: THIN, holes: seen.map(([u, v]) => [offset + u, TALL - v]) }
    : { name, model, on, middle, offset, length: offset + TALL, cover: width, between: model === 1 ? TALL : THIN, holes: seen.map(([u, v]) => [offset + TALL - v, width - u]) }
}
/** Au-delà, le croisement est au milieu de la pièce : gabarit sans fond, posé contre un trait. */
const FAR = 150
const longest = (p: Piece) => Math.max(...p.to.map((v, i) => v - p.from[i]))
interface Spot {
  piece: Piece
  model: 1 | 2
  on: Jig['on']
  /** Du bout gauche d'une poutre, ou du bas d'un poteau, au bord du croisement. */
  at: number
  /** Taille du croisement le long de la pièce. */
  size: number
}
const spots = (l: Layout): Spot[] =>
  l.crossings.flatMap(({ beam, post, alongX }): Spot[] => {
    const model = alongX ? 1 : 2
    // vu du côté droit, le bout gauche est celui de devant
    return [{ piece: beam, model, on: 'poutre', at: alongX ? post.from[0] - beam.from[0] : beam.to[2] - post.to[2], size: alongX ? THIN : TALL }, { piece: post, model, on: 'poteau', at: beam.from[1] - post.from[1], size: TALL }]
  })
/** Distance au bout le plus proche. */
const reach = (s: Spot) => {
  const after = Math.round((longest(s.piece) - s.at - s.size) * 100) / 100
  return s.at < after ? { offset: s.at, first: true } : { offset: after, first: false }
}
/** Un gabarit court par sorte, un long par distance qui sert, un sans fond s'il y a un croisement au milieu ; les mêmes à toutes les tailles de table. */
export const JIGS: Jig[] = ([1, 2] as const).flatMap((model) =>
  (['poutre', 'poteau'] as const).flatMap((on) => {
    const far = spots(layout(START)).filter((s) => s.model === model && s.on === on).map((s) => Math.max(0, reach(s).offset))
    return [...[...new Set(far.filter((d) => d <= FAR))].sort((a, b) => a - b).map((offset) => jig(model, on, offset)), ...(far.some((d) => d > FAR) ? [jig(model, on, 0, true)] : [])]
  }),
)

const rect = (x: number, y: number, w: number, h: number): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
export const cross = ([x, y]: Point, slot: number): Point[] => {
  const [a, s] = [ARM, slot / 2]
  return [[-s, -a], [s, -a], [s, -s], [a, -s], [a, s], [s, s], [s, a], [-s, a], [-s, s], [-a, s], [-a, -s], [-s, -s]].map(([u, v]): Point => [x + u, y + v])
}
/** Tenons des flancs dans le dos, le long de `s`. */
const tabs = (j: Jig): [number, number][] => [j.middle ? [2, 18] : [-6, 10], ...(j.length > 110 ? [[j.length / 2 - 8, j.length / 2 + 8] as [number, number]] : []), [j.length - 18, j.length - 2]]
export interface Shape {
  outline: Point[]
  holes: Point[][]
}
/** Où va le texte d'un flanc, entre les croix ou au-dessus : deux lignes, au milieu de `s`. */
export const TEXT = 5
export const textOf = (j: Jig, side: 'front' | 'rear') => {
  const apart = Math.abs(j.holes[0][1] - j.holes[1][1])
  const middle = j.offset + (j.length - j.offset) / 2
  const across = apart > 28 ? j.cover / 2 : 11
  const face = j.model === 1 ? { front: 'AVANT', rear: 'ARRIÈRE' } : { front: 'DROITE', rear: 'GAUCHE' }
  return { lines: [j.name.toUpperCase(), face[side]], at: [middle, across] as Point }
}
/** Les pièces d'un gabarit. `front` : le flanc à garder vers l'avant (1) ou vers la droite (2). */
export const partsOf = (j: Jig, slot = SLOT): { front: Shape; rear: Shape; back: Shape; stop: Shape | null; base: Shape | null } => {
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
    stop: j.middle ? null : { outline: rect(-PLY - 7, 10.2, wide + 2 * PLY + 14, C - 20.4), holes: [] },
  }
}

const n = (v: number) => String(Math.round(v * 100) / 100)
const path = (line: Point[]) => `M${line.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`
/** Les pièces rangées par rangées, sur autant de planches qu'il faut : de quoi écrire chaque plan. */
export const sheets = (slot = SLOT): { cuts: string[]; words: string[] }[] => {
  const [margin, gap] = [6, 4]
  interface Item {
    shape: Shape
    words: { text: string; at: Point; size: number }[]
  }
  const items: Item[] = JIGS.flatMap((j) => {
    const p = partsOf(j, slot)
    // le flanc arrière se dessine retourné : son texte est aussi dehors
    const flip = (line: Point[]) => line.map(([u, v]): Point => [-u, v])
    const side = (k: 'front' | 'rear') => {
      const { lines, at } = textOf(j, k)
      return lines.map((text, i) => ({ text, at: [k === 'front' ? at[0] : -at[0], at[1] + (i - 0.5) * (TEXT + 1) + 1.5] as Point, size: TEXT }))
    }
    const middle = (s: Shape): Point => [0, 1].map((k) => (Math.min(...s.outline.map((q) => q[k])) + Math.max(...s.outline.map((q) => q[k]))) / 2) as Point
    const name = (s: Shape, text: string, more: string[] = []) => {
      const lines = [text, j.name.toUpperCase(), ...more]
      return lines.map((t, i) => ({ text: t, at: [middle(s)[0], middle(s)[1] + (i - (lines.length - 1) / 2) * (TEXT + 1.5) + 1.8] as Point, size: TEXT }))
    }
    return [
      { shape: p.front, words: side('front') },
      { shape: { outline: flip(p.rear.outline), holes: p.rear.holes.map(flip) }, words: side('rear') },
      { shape: p.back, words: name(p.back, 'DOS', lettersOf(j)) },
      ...(p.base ? [{ shape: p.base, words: name(p.base, 'FACE') }] : []),
      ...(p.stop ? [{ shape: p.stop, words: name(p.stop, 'FOND') }] : []),
    ]
  })
  // essai : une fente par largeur
  items.push({ shape: { outline: rect(0, 0, 40, 26), holes: SLOTS.map((s, i) => rect(5 + i * 10 - s / 2, 10, s, 12)) }, words: SLOTS.map((s, i) => ({ text: nb(s, 1), at: [5 + i * 10, 7], size: 4 })) })
  const size = (it: Item) => [0, 1].map((k) => Math.max(...it.shape.outline.map((p) => p[k])) - Math.min(...it.shape.outline.map((p) => p[k])))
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
export const templateSvg = (sheet: number, slot = SLOT): string => {
  const { cuts, words } = sheets(slot)[sheet]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET.width}mm" height="${SHEET.height}mm" viewBox="0 0 ${SHEET.width} ${SHEET.height}">
<g id="decoupe" fill="none" stroke="#000" stroke-width="0.2">
${cuts.join('\n')}
</g>
<g id="gravure" fill="#1f5f99" font-family="sans-serif" text-anchor="middle">
${words.join('\n')}
</g>
</svg>
`
}

/** Comment tracer un croisement : quel gabarit, et où. `first` : bout gauche d'une poutre, haut d'un poteau ; `last` : l'autre bout, après un demi-tour. */
export interface Mark {
  piece: Piece
  jig: Jig
  where: 'first' | 'last' | 'slide'
  /** Sans fond : du bout gauche, ou du bas, au trait ; le gabarit se pose après le trait. */
  edge: number
  /** Cale à glisser au fond du gabarit : le chevron s'arrête d'autant avant le dehors du poteau. */
  shim: number
  /** Une seule tige : seule la croix de gauche se trace, vue de devant. */
  single: boolean
}
export const marks = (l: Layout): Mark[] =>
  spots(l).map((s, i): Mark => {
    const { single } = l.crossings[Math.floor(i / 2)]
    const { offset, first } = reach(s)
    const kind = JIGS.filter((j) => j.model === s.model && j.on === s.on)
    const fitted = kind.find((j) => !j.middle && Math.abs(j.offset - Math.max(0, offset)) < 0.01)
    if (fitted) return { piece: s.piece, jig: fitted, where: (s.on === 'poutre') === first ? 'first' : 'last', edge: 0, shim: Math.max(0, -offset), single }
    return { piece: s.piece, jig: kind.find((j) => j.middle)!, where: 'slide', edge: s.at, shim: 0, single }
  })
/** Les traits à tracer : là où se pose un gabarit sans fond. `from` : bout mesuré ; `to` : le trait ; `off` : côté libre de la pièce. */
export interface Trait {
  piece: Piece
  edge: number
  axis: 0 | 1 | 2
  from: P3
  to: P3
  off: P3
}
export const traits = (l: Layout): Trait[] => {
  const seen = new Set<string>()
  return marks(l).flatMap((m, i): Trait[] => {
    const key = `${l.pieces.indexOf(m.piece)}-${m.edge}`
    if (m.where !== 'slide' || seen.has(key)) return []
    seen.add(key)
    const { beam, post, alongX } = l.crossings[Math.floor(i / 2)]
    const other = m.piece === beam ? post : beam
    // en travers du croisement : z pour une poutre en largeur, x pour une poutre en profondeur
    const across = alongX ? 2 : 0
    const axis = m.piece === post ? 1 : alongX ? 0 : 2
    const middle = (p: Piece, k: number) => (p.from[k] + p.to[k]) / 2
    const side = Math.sign(middle(m.piece, across) - middle(other, across))
    const from = [0, 1, 2].map((k) => middle(m.piece, k)) as P3
    from[across] = side > 0 ? m.piece.to[across] : m.piece.from[across]
    from[axis] = axis === 2 ? m.piece.to[2] : m.piece.from[axis]
    const to = [...from] as P3
    to[axis] += axis === 2 ? -m.edge : m.edge
    const off: P3 = [0, 0, 0]
    off[across] = side * 60
    return [{ piece: m.piece, edge: m.edge, axis, from, to, off }]
  })
}
/** Les repères gravés sur le dos : quels chevrons, et à quel bout. Les mêmes à toutes les tailles de table. */
export const lettersOf = (j: Jig, l: Layout = layout(START)): string[] => {
  const mine = marks(l).filter((m) => m.jig.name === j.name)
  const at = (where: Mark['where']) => [...new Set(mine.filter((m) => m.where === where).map((m) => m.piece.mark))].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })).join(' ')
  const [first, last] = [at('first'), at('last')]
  const [a, b] = j.on === 'poutre' ? ['BOUT GAUCHE', 'BOUT DROIT'] : ['HAUT', 'BAS']
  /** Une liste trop longue passe à la ligne. */
  const wrap = (list: string) => list.split(' ').reduce<string[]>((lines, m) => {
    const line = lines.at(-1)
    return line && line.length + m.length < 16 ? [...lines.slice(0, -1), `${line} ${m}`] : [...lines, m]
  }, [])
  if (j.middle) return wrap(at('slide'))
  const [ones, others] = [first.split(' '), last.split(' ')]
  const both = ones.filter((m) => m && others.includes(m))
  if (both.length) {
    // presque tous aux deux bouts : seuls les autres sont dits à part
    const rest = (list: string[], end: string) => (list.some((m) => m && !both.includes(m)) ? [`${end} ${list.filter((m) => !both.includes(m)).join(' ')}`] : [])
    return [j.on === 'poutre' ? 'DEUX BOUTS' : 'HAUT ET BAS', ...wrap(both.join(' ')), ...rest(ones, a), ...rest(others, b)]
  }
  return [...(first ? [a, ...wrap(first)] : []), ...(last ? [b, ...wrap(last)] : [])]
}
/** Chaque gabarit, les chevrons qu'il sert à tracer, et combien de fois on le pose. */
export const jigTable = (l: Layout): string => {
  const all = marks(l)
  const rows = JIGS.map((j) => {
    const mine = all.filter((m) => m.jig === j)
    const of = [...new Set(mine.map((m) => m.piece.mark))].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }))
    return `| **${j.name}** | ${of.join(' ')} | ${mine.length} |`
  })
  return ['| Gabarit | Chevrons | Poses |', '|---|---|---|', ...rows, `| **Total** | ${new Set(all.map((m) => m.piece)).size} chevrons | **${all.length}** |`].join('\n')
}
const COLS = ['gauche', 'milieu', 'droite']
const ROWS = ['Devant', 'Milieu', 'Arrière']
export const markTable = (l: Layout, on: Jig['on']): string => {
  const all = marks(l)
  const ends = on === 'poutre' ? { first: 'bout gauche', last: 'bout droit' } : { first: 'en haut', last: 'en bas' }
  const rows: string[] = []
  for (const p of l.pieces.filter((q) => q.part === (on === 'poutre' ? 'poutres' : 'poteaux'))) {
    const mine = all.filter((m) => m.piece === p).sort((a, b) => a.jig.model - b.jig.model || a.jig.offset - b.jig.offset)
    const how = [...new Set(mine.map((m) => m.jig))].flatMap((j) => {
      const [fitted, slid] = [mine.filter((m) => m.jig === j && m.where !== 'slide'), mine.filter((m) => m.jig === j && m.where === 'slide')]
      const at = fitted.length === 2 ? (on === 'poutre' ? 'aux deux bouts' : 'en haut et en bas') : fitted.length ? ends[fitted[0].where as 'first' | 'last'] : ''
      const shims = fitted.filter((m) => m.shim).map((m) => `, avec **cale de ${nb(m.shim)} mm** ${fitted.length === 2 ? `au ${ends[m.where as 'first' | 'last']}` : 'au fond'}`).join('')
      const one = (m?: Mark) => (m?.single ? ', **croix de gauche seulement**, vue de devant' : '')
      return [...(at ? [`**${j.name}** : ${at}${shims}${one(fitted.find((m) => m.single))}`] : []), ...slid.map((m) => `**${j.name}** : trait à **${nb(m.edge)} mm**${one(m)}`)]
    })
    const i = l.posts.indexOf(p)
    const name = on === 'poutre' ? `${p.name} (${Math.round(longest(p))} mm)` : `${ROWS[Math.floor(i / 3)]}, ${COLS[i % 3]}`
    rows.push(`| **${p.mark}** | ${name} | ${how.join('<br>')} |`)
  }
  return [`| Repère | ${on === 'poutre' ? 'Poutre' : 'Poteau'} | Gabarits à poser |`, '|---|---|---|', ...rows].join('\n')
}
