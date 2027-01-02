/**
 * Appui pour une grande planche posée à l'équerre de l'établi, à la demande de l'utilisateur : un seul chevron, au milieu de la table de droite, pour toutes les largeurs, glissé par devant seulement quand il en a besoin. Il glisse dans un long trou, à son idée : les deux poutres de niveau (H5, H6) entaillées d'un tiers dessous, un rail de chaque côté, une planche dessus. Il est plus bas que la table : des rehausseurs portent la planche au niveau, et la lame passe au-dessus du chevron sans le toucher. Deux serre-joints bloquent la planche sur la table. Proposé, pas essayé.
 */
import { BACK, BATTEN, PANEL, PLAY, PROP, TALL, THIN, type Layout, type P3 } from './layout.ts'
import type { Screw } from './screws.ts'

export interface PropPart { mark?: string; name: string; from: P3; to: P3 }
/** Une coupe à essayer dans la vue : largeur de la planche, angle (degrés, 0 d'équerre, négatif : penché dans l'autre sens), du bord de la table au milieu du trait, et au milieu du rehausseur le plus proche, qui coulisse : hors de la lame et des serre-joints. */
export interface Trial { wide: number; turn: number; at: number; riser: number }
/** Les coupes d'exemple, à la demande de l'utilisateur : 60 et 40 de large, toutes en biais, à différents endroits. La première est montrée au départ. Contrôlées une par une (`scripts/saw-cut.mjs`). */
export const TRIALS: Trial[] = [
  { wide: 600, turn: 30, at: 350, riser: PROP.risers[0] },
  { wide: 600, turn: 30, at: 300, riser: 600 },
  { wide: 600, turn: 20, at: 220, riser: 500 },
  { wide: 600, turn: -20, at: 260, riser: 530 },
  { wide: 400, turn: 30, at: 260, riser: 590 },
  { wide: 400, turn: 30, at: 300, riser: 630 },
  { wide: 400, turn: -30, at: 320, riser: 640 },
  { wide: 400, turn: 20, at: 180, riser: 700 },
  { wide: 400, turn: -20, at: 240, riser: 750 },
]
/** Dessus des poutres de niveau, puis fond de leurs entailles. */
const BED = -PANEL - TALL - PLAY
const FLOOR = BED - PROP.sink
export const propBeam = (l: Layout): PropPart & { mark: string } => ({ mark: 'A1', name: 'Chevron d’appui', from: [l.prop - THIN / 2, FLOOR, PROP.back], to: [l.prop + THIN / 2, FLOOR + TALL, PROP.out] })
/** Les deux rails, des lambourdes refendues sur H5 et H6, de chaque côté du chevron, un peu plus hauts que lui : un petit jeu (`PROP.play`), à sa demande. */
export const propRails = (l: Layout): PropPart[] => [-1, 1].map((k) => {
  const [a, b] = [l.prop + k * (THIN / 2 + PROP.play), l.prop + k * (THIN / 2 + PROP.play + BATTEN.thin)].sort((p, q) => p - q)
  return { name: 'Rail du chevron d’appui', from: [a, BED, -600], to: [b, FLOOR + TALL + PROP.play, -84] }
})
/** La planche du dessus, à son idée : elle ferme le trou sur toute sa longueur, et empêche le chevron de se lever. */
export const propLid = (l: Layout): PropPart => {
  const [a, b] = propRails(l)
  return { name: 'Planche du dessus du chevron d’appui', from: [a.from[0], a.to[1], a.from[2]], to: [b.to[0], a.to[1] + PANEL, a.to[2]] }
}
/** Butée de fond, à sa demande : un bout de lambourde dans l'entaille de H6 arrête le chevron quand on le rentre. */
export const propStop = (l: Layout): PropPart => ({ name: 'Butée de fond du chevron d’appui', from: [l.prop - THIN / 2, FLOOR, PROP.back - BATTEN.thin], to: [l.prop + THIN / 2, FLOOR + BATTEN.thin, PROP.back] })
/** Un rehausseur, à la demande de l'utilisateur : une barre d'un seul morceau, à la bonne hauteur, du chevron raboté, et deux joues de la même largeur qu'elle, à cheval sur le chevron. `z` : son milieu. */
export const riser = (l: Layout, z: number): PropPart[] => {
  const half = THIN / 2
  const top = FLOOR + TALL
  return [
    { name: 'Rehausseur, barre', from: [l.prop - PROP.bar / 2, top, z - half], to: [l.prop + PROP.bar / 2, 0, z + half] },
    ...[-1, 1].map((k): PropPart => {
      const [a, b] = [l.prop + (k * THIN) / 2, l.prop + k * (THIN / 2 + BATTEN.thin)].sort((p, q) => p - q)
      return { name: 'Rehausseur, joue', from: [a, top - BATTEN.tall, z - half], to: [b, top, z + half] }
    }),
  ]
}
export const propRisers = (l: Layout, trial = TRIALS[0]): PropPart[] => [trial.riser, PROP.risers[1]].flatMap((z) => riser(l, z))
/** Les deux barres se rabotent d'un seul morceau, puis se coupent : trop court, le bois accroche dans la raboteuse. */
export const RISER_STOCK = { mark: 'A2', name: 'Barres des rehausseurs, d’un seul morceau', length: 2 * PROP.bar + 50 }
/** Lambourdes : rails, butée et joues. */
export const propBattens = (l: Layout): PropPart[] => [...propRails(l), propStop(l), ...propRisers(l).filter((p) => p.name.endsWith('joue'))]
/** Planche d'exemple de 2 m, le bout contre le fond ; `wide` : la plus large. */
export const PLANK = { long: 2000, wide: 600, thick: 27, back: -590 }
export const plankBox = (l: Layout, { wide } = TRIALS[0]): PropPart => ({ name: 'planche', from: [l.prop - wide / 2, 0, PLANK.back], to: [l.prop + wide / 2, PLANK.thick, PLANK.back + PLANK.long] })
/**
 * Calcul simple, pour une planche de `kg`, et `push` kg de plus à son bout : elle porte sur le bord de la table et sur le rehausseur du bout.
 * `lift` : ce que la planche du dessus retient (kg) ; `beam` : la contrainte de H5, entaillée, avec 50 kg de plus sur la table (MPa) ; `sag` : la flèche au bout du chevron (mm) ; `stress` : sa contrainte (MPa) ; `tip` : ce qui fait basculer l'établi autour de ses pieds de devant (kg × mm).
 */
export const propLoad = (kg: number, push: number, long = PLANK.long) => {
  const [pivot, hold, end] = [-113, PROP.back + PROP.hold / 2, PROP.risers[1]]
  const middle = PLANK.back + long / 2
  const force = (kg * middle + push * (PLANK.back + long)) / end
  const [reach, held] = [end - pivot, pivot - hold]
  const lift = (force * reach) / held
  /** Entre deux poteaux, le chevron au milieu, la table sur ses deux traverses. */
  const span = 610
  const moment = 9.81 * (((force + lift) * span) / 4 + 25 * (span / 2 - PROP.beside))
  return { lift, beam: moment / ((THIN * (TALL - PROP.sink) ** 2) / 6), sag: (force * 9.81 * reach ** 2 * (reach + held)) / (3 * 9000 * ((THIN * TALL ** 3) / 12)), stress: (force * reach * 9.81) / ((THIN * TALL ** 2) / 6), tip: kg * (middle + 52) + push * (PLANK.back + long + 52) }
}
/** Le plus bas, au bord de la table, à cet endroit : traverse, renfort à fleur, ou plateau seul. */
export const underEdge = (l: Layout, x: number): number => Math.min(...l.pieces.filter((p) => ['plateaux', 'traverses', 'fleur'].includes(p.part) && p.from[0] < x && p.to[0] > x).map((p) => p.from[1]))
/** Les deux serre-joints, ceux de la rallonge à butée, à la demande de l'utilisateur : en diagonale dans les deux coins, entre le côté de la planche et le bord de la table. `at` : où se pose leur origine, avancée de `CORNER` pour que le bras du dessous passe à côté de la traverse ; `turn` : autour de la verticale. Dessus de la planche, dessous de ce qu'il y a au bord de la table. */
const CORNER = [1, 12]
export const propClamps = (l: Layout, trial = TRIALS[0]) => [-1, 1].map((k) => {
  const { from, to } = plankBox(l, trial)
  return { at: [(k < 0 ? from : to)[0] - k * CORNER[0], 0, CORNER[1]] as P3, turn: (k * Math.PI) / 4, top: to[1], low: underEdge(l, (k < 0 ? from : to)[0]) }
})
/** Les deux serre-joints du rehausseur du bout, à la demande de l'utilisateur : un de chaque côté, ils pincent la planche sur lui. Après la coupe, le morceau de devant y reste donc tenu. Planche aussi large que lui : à ses deux bouts, un peu devant son milieu, pour passer à côté de ceux du guide. Planche plus étroite : en diagonale, dans le coin entre elle et lui, devant. */
export const riserClamps = (l: Layout, trial = TRIALS[0]) => [-1, 1].map((k) => {
  const { from, to } = plankBox(l, trial)
  const side = (k < 0 ? from : to)[0]
  const narrow = trial.wide < PROP.bar
  const at: P3 = narrow ? [side, 0, PROP.risers[1] + THIN / 2] : [side + k, 0, PROP.risers[1] + 12]
  return { at, turn: (k * Math.PI) / (narrow ? 4 : 2), top: to[1], low: FLOOR + TALL }
})
/** Vis de la planche du dessus, à la demande de l'utilisateur : beaucoup, pour qu'elle ne bouge pas. Une rangée en quinconce dans chaque rail, 4 × 40, tête au ras. */
export const LID = { screws: 12, apart: 8, end: 20, long: 40 }
export const lidScrews = (l: Layout): Screw[] => {
  const top = propLid(l).to[1]
  return propRails(l).flatMap(({ from, to }) => Array.from({ length: LID.screws }, (_, i): Screw => ({
    at: [(from[0] + to[0]) / 2 + (i % 2 ? LID.apart : -LID.apart), top, from[2] + LID.end + (i * (to[2] - from[2] - 2 * LID.end)) / (LID.screws - 1)], axis: 1, dir: -1, long: LID.long,
  })))
}
/**
 * Son rangement, à la demande de l'utilisateur : pendu dehors, debout contre le poteau du fond à droite (V16), enfilé sur une vis M8 × 120, la même que celles des réglages, par un trou percé dans le chevron. Son bout de devant en haut.
 * `up` : du bout de devant au trou, loin de là où il plie le plus ; `hole` : le diamètre, large pour l'enlever facilement, sans écrou, à sa demande ; `floor` : de jour au sol ; `back` : ce qu'il dépasse derrière le poteau, pour laisser sortir la règle ; `sunk` : la tête d'un côté, et de l'autre l'écrou qui la bloque, à sa demande, noyés dans le poteau.
 */
export const HANG = { up: 510, hole: 20, floor: 30, back: 3, sunk: 17, long: 120 }
/** Le trou du chevron en place : de haut en bas. */
export const hangHole = (l: Layout): P3 => [l.prop, propBeam(l).to[1], PROP.out - HANG.up]
export const propStored = (l: Layout) => {
  const post = l.pieces.find((p) => p.name === 'Poteau du fond' && Math.abs(p.to[0] - l.right) < 0.1)!
  const long = PROP.out - PROP.back
  const low = l.ground(l.right + TALL / 2) + HANG.floor
  const from: P3 = [post.to[0], low, post.from[2] - HANG.back]
  const to: P3 = [from[0] + TALL, low + long, from[2] + THIN]
  const hole: P3 = [to[0], to[1] - HANG.up, (from[2] + to[2]) / 2]
  // `at` : la vis, contre le haut du trou
  return { post, from, to, hole, at: [post.to[0], hole[1] + HANG.hole / 2 - 4, hole[2]] as P3 }
}
/**
 * Où vont les rehausseurs, à la demande de l'utilisateur : sous l'extincteur, dehors, à cheval sur un bout de chevron qui sort contre la poutre basse de droite, comme sur le chevron d'appui. Leurs barres suivent le côté de l'établi, d'avant en arrière : en travers du chevron rangé, le mur gênait.
 * `gap` : de jour entre l'établi, eux deux et le bout ; `screws` : ses deux vis, par-dessus, x depuis le dedans de la poutre, z depuis le milieu du support, loin de celles du guide de la raboteuse ; `long` : elles ne ressortent pas.
 */
export const PERCH = { gap: 4, screws: [[13, 14], [41, -17]], long: 50, mark: 'A3' }
/** Le support : emboîté à mi-bois sur la poutre, à sa demande, à fleur de son dessus. `solids` : sa languette, puis le reste. */
export const perch = (l: Layout): PropPart & { mark: string; beam: PropPart; solids: PropPart[] } => {
  const beam = l.pieces.find((p) => p.name === 'Poutre basse de côté' && Math.abs(p.to[0] - (l.right - THIN)) < 0.1)!
  const name = 'Support des rehausseurs'
  const [a, b] = [PROP.perch - THIN / 2, PROP.perch + THIN / 2]
  const from: P3 = [beam.from[0], beam.from[1], a]
  const to: P3 = [l.right + 2 * THIN + 3 * PERCH.gap, beam.to[1], b]
  return { mark: PERCH.mark, name, beam, from, to, solids: [{ name, from: [from[0], beam.notch!.down, a], to: [beam.to[0], to[1], b] }, { name, from: [beam.to[0], from[1], a], to }] }
}
export const risersStored = (l: Layout): PropPart[] => [0, 1].flatMap((i) => {
  const top = perch(l).to[1]
  const [a, b] = [l.right + PERCH.gap + i * (THIN + PERCH.gap), l.right + (i + 1) * (THIN + PERCH.gap)]
  return [
    { name: 'Rehausseur, barre', from: [a, top, PROP.perch - PROP.bar / 2], to: [b, top - FLOOR - TALL, PROP.perch + PROP.bar / 2] },
    ...[-1, 1].map((k): PropPart => {
      const [c, d] = [PROP.perch + (k * THIN) / 2, PROP.perch + k * (THIN / 2 + BATTEN.thin)].sort((p, q) => p - q)
      return { name: 'Rehausseur, joue', from: [a, top - BATTEN.tall, c], to: [b, top, d] }
    }),
  ]
})
export const perchScrews = (l: Layout): Screw[] => {
  const { from, to } = perch(l)
  return PERCH.screws.map(([x, z]): Screw => ({ at: [from[0] + x, to[1], PROP.perch + z], axis: 1, dir: -1, long: PERCH.long }))
}
