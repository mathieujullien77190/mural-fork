/** Gabarits de perçage de tous les trous du châssis et des réglages, à la demande de l'utilisateur, comme ceux de la table pour la scie : quels modèles, où les poser, et leurs traits. Leurs pièces viennent de `lib/jigs`. */
import { type JigShape, type JigWords, type Point } from '#lib/jigs'
import { nb } from '#lib/ui'
import { layout, START, WEDGE, type Bolt, type Layout, type P3, type Piece } from './layout.ts'

export interface Jig extends JigShape {
  key: string
  /** Du bout du chevron au milieu des trous ; `null` : étui, posé contre un trait. */
  reach: number | null
  /** Du trait au milieu des trous. */
  half: number
  /** Trou hors du milieu : de combien, vers le dos du gabarit. */
  off: number
}
/** Un endroit à percer sur un chevron. Le début d'un chevron : son bout gauche, son bout de devant, ou son haut. */
interface Spot {
  piece: Piece
  bolts: Bolt[]
  /** Axe du chevron, puis celui en travers des trous. */
  along: 0 | 1 | 2
  across: 0 | 1 | 2
  between: number
  cover: number
  /** Du début du chevron au milieu des trous, et la longueur du chevron. */
  at: number
  long: number
  /** Demi-écart des trous, le long et en travers ; `off`, signé, sur `across` pour un trou seul. */
  apart: Point
  off: number
}
const round = (v: number) => Math.round(v * 100) / 100
const spots = (l: Layout): Spot[] => {
  const groups = new Map<string, Bolt[]>()
  l.bolts.forEach((b, i) => {
    // deux par croisement, percés ensemble ; ceux des deuxièmes coulisses, loin l'un de l'autre, un par un
    const key = b.use === 'Châssis' && !b.through.some((p) => p.name === 'Coulisse, deuxième') ? b.through.map((p) => l.pieces.indexOf(p)).join('-') : `seul-${i}`
    groups.set(key, [...(groups.get(key) ?? []), b])
  })
  return [...groups.values()].flatMap((bolts) => bolts[0].through.map((piece): Spot => {
    const size = piece.to.map((v, i) => v - piece.from[i])
    const along = size.indexOf(Math.max(...size)) as 0 | 1 | 2
    const through = bolts[0].dir.findIndex((v) => v)
    const across = (3 - along - through) as 0 | 1 | 2
    const mean = (k: number) => bolts.reduce((n, b) => n + b.at[k], 0) / bolts.length
    const half = (k: number) => round(Math.abs(bolts[0].at[k] - bolts[bolts.length - 1].at[k]) / 2)
    return {
      piece, bolts, along, across, between: size[through], cover: size[across], long: size[along],
      at: round(along === 0 ? mean(0) - piece.from[0] : piece.to[along] - mean(along)),
      apart: [half(along), half(across)], off: round(mean(across) - (piece.from[across] + piece.to[across]) / 2),
    }
  }))
}
const keyOf = (s: Spot) => [s.between, s.cover, ...s.apart, Math.abs(s.off)].join('/')
/** Au moins autant de poses au même endroit d'un bout : un gabarit à fond, qui bute, sans rien mesurer. */
const OFTEN = 5
/** Au-delà, il serait trop long. */
const FAR = 150
/** Du bord du croisement à son milieu, pour les étuis : le trait tombe au bord de l'autre chevron. */
/** Court pour les cales de la planche de devant : leurs boulons sont près de leur bout. */
const halfOf = ([s, c]: Point, between: number, cover: number) => (between === 58 && cover === 64 && c === 18 ? WEDGE.long + WEDGE.at : s > 30 ? s + 20 : s > 18 ? 2 * s : s === 15 || (!s && !c) ? 29 : between === 58 || c ? 32 : 29)
const ends = (s: Spot) => [s.at, round(s.long - s.at)]
export const JIGS: Jig[] = (() => {
  const kinds = new Map<string, Spot[]>()
  for (const s of spots(layout(START))) kinds.set(keyOf(s), [...(kinds.get(keyOf(s)) ?? []), s])
  const out: Omit<Jig, 'name'>[] = []
  for (const [key, list] of kinds) {
    const { between, cover, apart, off } = list[0]
    const half = halfOf(apart, between, cover)
    const count = new Map<number, number>()
    for (const s of list) for (const d of new Set(ends(s))) if (d <= FAR) count.set(d, (count.get(d) ?? 0) + 1)
    const fits = [...count].filter(([, n]) => n >= OFTEN).map(([d]) => d).sort((a, b) => a - b)
    const holes = (d: number): Point[] => (apart[0] || apart[1] ? [-1, 1] : [0]).map((k) => [d + k * apart[0], cover / 2 - Math.abs(off) + k * apart[1]])
    for (const d of fits) out.push({ key, reach: d, half, off: Math.abs(off), middle: false, length: Math.max(58, d + half), cover, between, holes: holes(d) })
    if (list.some((s) => !ends(s).some((d) => fits.includes(d)))) out.push({ key, reach: null, half, off: Math.abs(off), middle: true, length: 2 * half, cover, between, holes: holes(half) })
  }
  return out.map((j, i) => ({ ...j, name: `G${i + 1}` }))
})()

/** Où poser un gabarit : au début ou à la fin du chevron, en butée, ou contre un trait, à `edge` du début, côté fin. */
export interface Pose extends Spot { jig: Jig; where: 'first' | 'last' | 'slide'; edge: number }
export const poses = (l: Layout): Pose[] => spots(l).map((s) => {
  const kind = JIGS.filter((j) => j.key === keyOf(s))
  const [first, last] = ends(s).map((d) => kind.find((j) => j.reach === d))
  if (first) return { ...s, jig: first, where: 'first', edge: 0 }
  if (last) return { ...s, jig: last, where: 'last', edge: 0 }
  const jig = kind.find((j) => j.middle)!
  return { ...s, jig, where: 'slide', edge: round(s.at - jig.half) }
})
/** Le gabarit des bouts de poteau : la croix de son fond marque le trou du pied. */
const top = poses(layout(START)).find((p) => p.along === 1 && p.where === 'first' && p.apart[1] === 15)!.jig
top.tip = true
export const FOOT_JIG = top

/** Traits à tracer, demande de l'utilisateur : partout où le gabarit n'est pas en butée. */
export interface Trait { piece: Piece; axis: 0 | 1 | 2; edge: number; at: number; jigs: string[] }
export const traits = (l: Layout): Trait[] => {
  const out: Trait[] = []
  for (const p of poses(l)) {
    if (p.where !== 'slide' || p.edge < 0.01) continue
    const same = out.find((t) => t.piece === p.piece && Math.abs(t.edge - p.edge) < 0.01)
    if (same) {
      if (!same.jigs.includes(p.jig.name)) same.jigs.push(p.jig.name)
    } else out.push({ piece: p.piece, axis: p.along, edge: p.edge, at: p.along === 0 ? p.piece.from[0] + p.edge : p.piece.to[p.along] - p.edge, jigs: [p.jig.name] })
  }
  return out
}
/** D'où se mesure un trait. */
export const FROM = ['du bout gauche', 'du haut', 'du bout de devant']
const END = [['à gauche', 'à droite'], ['en haut', 'en bas'], ['devant', 'derrière']]

const byMark = (a: string, b: string) => a.localeCompare(b, 'fr', { numeric: true })
const marksOf = (list: Pose[]) => [...new Set(list.map((p) => p.piece.mark))].sort(byMark)
/** De quel côté tourner le dos, quand le trou n'est pas au milieu. */
const facing = (p: Pose) => (p.across === 2 ? 'vers l’avant' : 'vers le centre')
/** Une liste trop longue passe à la ligne. */
const wrap = (list: string[], width: number) => list.reduce<string[]>((lines, m) => {
  const line = lines.at(-1)
  return line && line.length + m.length < width ? [...lines.slice(0, -1), `${line} ${m}`] : [...lines, m]
}, [])
export const wordsOf = (j: Jig, l: Layout = layout(START)): JigWords => {
  const mine = poses(l).filter((p) => p.jig === j)
  const flank = (): { lines: string[]; at: Point } => {
    const [a, b] = [j.holes[0][1], j.holes[j.holes.length - 1][1]]
    return { lines: [j.name, j.middle ? 'TRAIT' : 'BUTÉE'], at: [j.length / 2, Math.abs(a - b) > 28 ? j.cover / 2 : a < j.cover / 2 - 1 ? j.cover - 11 : 11] }
  }
  return { front: flank(), rear: flank(), back: [...(j.off ? [facing(mine[0]).toUpperCase()] : []), ...wrap(marksOf(mine), j.length < 58 ? 8 : 16)] }
}
const table = (head: string[], rows: string[][]) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n')
/** Chaque gabarit : comment il se cale, ce qu'il perce, et combien de fois on le pose. */
export const jigTable = (l: Layout): string => {
  const all = poses(l)
  const rows = JIGS.map((j) => {
    const mine = all.filter((p) => p.jig === j)
    const what = j.off ? `Réglage, à ${nb(j.off)} mm du milieu : **dos ${facing(mine[0])}**` : j.holes.length === 1 ? (mine.some((p) => p.bolts[0].use === 'Châssis') ? 'Un trou au milieu' : 'Réglage, un trou au milieu') : `Boulons, deux trous à ${nb(Math.hypot(j.holes[1][0] - j.holes[0][0], j.holes[1][1] - j.holes[0][1]))} mm`
    return [`**${j.name}**`, j.middle ? 'Étui, contre un trait' : 'En butée au bout', what, marksOf(mine).join(' '), String(mine.length)]
  })
  return table(['Gabarit', 'Se cale', 'Perce', 'Chevrons', 'Poses'], [...rows, ['**Total**', '', '', `${new Set(all.map((p) => p.piece)).size} chevrons`, `**${all.length}**`]])
}
/** Pour chaque chevron, les gabarits à poser ; ceux qui se tracent pareil sont sur la même ligne. */
export const poseTable = (l: Layout): string => {
  const all = poses(l)
  const rows = new Map<string, string[]>()
  for (const piece of [...new Set(all.map((p) => p.piece))].sort((a, b) => byMark(a.mark, b.mark))) {
    const mine = all.filter((p) => p.piece === piece)
    const { along } = mine[0]
    const how = JIGS.flatMap((j) => {
      const here = mine.filter((p) => p.jig === j)
      if (!here.length) return []
      const at = (['first', 'last'] as const).filter((w) => here.some((p) => p.where === w)).map((w) => END[along][w === 'first' ? 0 : 1])
      const lines = here.filter((p) => p.where === 'slide').map((p) => p.edge).sort((a, b) => a - b)
      const [flush, drawn] = [lines.some((e) => e < 0.01), lines.filter((e) => e >= 0.01)]
      if (flush) at.push(`au ras ${FROM[along]}`)
      if (drawn.length) at.push(`${drawn.length > 1 ? 'traits' : 'trait'} à **${drawn.map((e) => nb(e, Number.isInteger(e) ? 0 : 1)).join('**, **')} mm**`)
      return [`**${j.name}** : ${at.join(', ')}`]
    })
    const line = `${piece.name} | ${FROM[along]} | ${how.join('<br>')}`
    rows.set(line, [...(rows.get(line) ?? []), piece.mark])
  }
  return table(['Repères', 'Chevron', 'Traits mesurés', 'Gabarits à poser'], [...rows].sort((a, b) => byMark(a[1][0], b[1][0])).map(([line, marks]) => [`**${marks.join(' ')}**`, line]))
}
/** Où un gabarit posé met ses croix, sur les trois axes : pour le contrôle. */
export const crossesOf = (p: Pose): P3[] => p.jig.holes.map(([s, c]) => {
  const from = p.where === 'last' ? p.long - s : p.where === 'first' ? s : p.edge + s
  const at = [...p.bolts[0].at] as P3
  at[p.along] = p.along === 0 ? p.piece.from[0] + from : p.piece.to[p.along] - from
  // le dos est du côté de `off` ; sinon, d'un côté ou de l'autre : les croix sont symétriques
  at[p.across] = p.off < 0 ? p.piece.from[p.across] + c : p.piece.to[p.across] - c
  return at
})
