/**
 * Guide et patin pour sa scie circulaire, à la demande de l'utilisateur : couper en biais une planche posée sur le chevron d'appui. Le patin reste sur la scie, sa languette court dans la rainure du guide ; le bord du guide est la ligne de coupe.
 * Proposé, pas essayé. La scie n'est pas chez lui : tout ce qui vient d'elle est supposé.
 */
import { PROP, PANEL, type Layout, type P3 } from './layout.ts'
import { plankBox, TRIALS, type PropPart, type Trial } from './props.ts'

/** Sa Makita, supposée. `sole` : de la lame au bord de la semelle, côté moteur ; `other` : de l'autre côté ; `long`, `thick` : la semelle ; `depth` : profondeur de coupe, de mémoire ; `radius` : lame de 190 ; `guard` : place du capot mobile, de la lame au patin. */
export const CIRCULAR = { sole: 120, other: 40, long: 300, thick: 3, depth: 66, radius: 95, guard: 20 }
/** `from`, `to` : ses deux bouts, depuis le milieu de la coupe ; `wide` : fini ; `trim` : ce que la scie lui enlève à sa première passe ; `groove` : la rainure, son bord puis sa largeur et sa profondeur ; `beyond` : ce que la lame dépasse sous le bois, 2 cm, à la demande de l'utilisateur ; `least` : au moins, pour un bois épais ; `park` : où est la scie, avant le bois. L'angle et la place viennent de la coupe choisie (`TRIALS`). */
export const GUIDE = { from: -450, to: 650, wide: 275, trim: 6, groove: { at: 135, wide: 10, deep: 8 }, beyond: 20, least: 5, park: 450 }
/** Où la scie s'arrête : lame sortie du bois, 1 cm plus loin. */
export const guideEnd = ({ wide, turn }: Trial) => -Math.ceil(wide / 2 / Math.cos((turn * Math.PI) / 180) + Math.sqrt(CIRCULAR.radius ** 2 - (CIRCULAR.radius - GUIDE.beyond) ** 2) + 9)
/** L'animation de la coupe, dans l'ordre, à la demande de l'utilisateur ; `long` : en secondes ; `text` : ce qui s'affiche. */
export const CUT_STEPS = [
  { id: 'chevron', long: 4, text: 'Décroche le chevron d’appui, et glisse-le sous la table jusqu’à sa butée.' },
  { id: 'rehausse', long: 4, text: 'Prends les deux rehausseurs sous l’extincteur, et pose-les sur le chevron.' },
  { id: 'planche', long: 5, text: 'Prends la planche dans le range-bois, par le bout libre. Pose-la, son bout contre le fond, le trait déjà tracé.' },
  { id: 'serre', long: 6, text: 'Prends les serre-joints au râtelier, et serre-la : deux serre-joints sur la table, deux sur le rehausseur du bout.' },
  { id: 'guide', long: 3, text: 'Sors le guide de sous la caisse à copeaux, et pose son bord sur le trait.' },
  { id: 'bride', long: 3.5, text: 'Serre le guide, un serre-joint à chaque bout.' },
  { id: 'scie', long: 1.5, text: 'Pose la scie dans la rainure, débranchée. Fais une passe à vide.' },
  { id: 'branche', long: 1.5, text: 'Branche la scie, en dernier. Le câble reste derrière elle.' },
  { id: 'coupe', long: 7, text: 'Lance-la avant de toucher le bois, et pousse sans forcer. À la fin, quelqu’un tient le morceau de devant.' },
  { id: 'arrêt', long: 1.5, text: 'Attends que la lame soit arrêtée.' },
  { id: 'débranche', long: 1.2, text: 'Débranche la scie, avant de toucher au reste.' },
  { id: 'range', long: 1.5, text: 'Enlève la scie.' },
  { id: 'débride', long: 3, text: 'Desserre le guide.' },
  { id: 'enlève', long: 1.2, text: 'Enlève le guide.' },
  { id: 'devant', long: 5, text: 'Tiens le morceau de devant, desserre-le, puis enlève-le.' },
  { id: 'fond', long: 5, text: 'Desserre les deux derniers serre-joints, et enlève l’autre morceau.' },
  { id: 'fin', long: 1, text: 'Fini. Enlève le chevron, il dépasse de 1 m, et range-le contre V16, les rehausseurs sous l’extincteur, le guide et son patin sur H14 et H16.' },
] as const
export type CutStep = (typeof CUT_STEPS)[number]['id']
export const CUT_LONG = CUT_STEPS.reduce((n, s) => n + s.long, 0)
const smooth = (k: number) => k * k * (3 - 2 * k)
/** Où en est chaque chose à l'heure `t` : 0 pas là, 1 posée ou serrée ; `x` : la scie le long du guide ; `done` : la coupe est finie ; `split` : la planche est en deux. */
export const runAt = (trial: Trial, t: number) => {
  const starts = CUT_STEPS.map((_, i) => CUT_STEPS.slice(0, i).reduce((n, s) => n + s.long, 0))
  const index = Math.max(0, starts.findLastIndex((s) => t >= s))
  /** Avancement d'une étape, ou d'une part de celle-ci. */
  const part = (id: CutStep, from = 0, to = 1) => {
    const i = CUT_STEPS.findIndex((s) => s.id === id)
    return Math.min(1, Math.max(0, ((t - starts[i]) / CUT_STEPS[i].long - from) / (to - from)))
  }
  const go = (id: CutStep, from = 0, to = 1) => smooth(part(id, from, to))
  const there = (k: number, gone: number) => k * (1 - gone)
  const front = 1 - go('devant', 0.5)
  return {
    step: index,
    beam: part('chevron'),
    risers: [part('rehausse', 0, 0.75), part('rehausse', 0.25)],
    plank: part('planche'),
    table: there(go('serre', 0, 0.5), go('fond', 0, 0.45)),
    riser: there(go('serre', 0.5), go('devant', 0, 0.45)),
    guide: there(part('guide'), go('enlève')),
    clamps: there(go('bride'), go('débride')),
    saw: there(go('scie'), go('range')),
    plug: there(go('branche'), go('débranche')),
    x: GUIDE.park + (guideEnd(trial) - GUIDE.park) * part('coupe'),
    cutting: part('coupe') > 0 && part('coupe') < 1,
    done: part('coupe') === 1,
    split: part('devant') > 0,
    front,
    back: 1 - go('fond', 0.5),
  }
}
/** Le patin, qui reste sous la scie : plaque de contreplaqué de 3 mm, languette, cales et griffes dans des tasseaux de MDF de 40 × 10. `tip` : ce que chaque griffe prend de la semelle. */
export const SLED = { long: 400, plate: 3, from: CIRCULAR.guard, to: 165, strip: [40, 10], tongue: 7, claw: 70, tip: 25, rows: [45, 95] }
/** Bois le plus épais coupé avec lui, la lame sortie au moins de `least`. */
export const GUIDE_DEEP = CIRCULAR.depth - PANEL - SLED.plate - GUIDE.least
/** Origine : milieu de la coupe, dessus du bois. x le long de la coupe, le guide du côté de z, celui du bout de la planche. */
export const guideBox = (): PropPart => ({ name: 'Guide de scie', from: [GUIDE.from, 0, 0], to: [GUIDE.to, PANEL, GUIDE.wide] })
/** Le patin, `x` : le milieu de la scie. Même origine. */
export const sledPieces = (x = 0): PropPart[] => {
  const top = PANEL + SLED.plate
  const [wide, thick] = SLED.strip
  const end = CIRCULAR.long / 2
  const g = GUIDE.groove
  const out: PropPart[] = [
    { name: 'Patin, plaque', from: [-SLED.long / 2, PANEL, SLED.from], to: [SLED.long / 2, top, SLED.to] },
    { name: 'Patin, languette', from: [-SLED.long / 2, PANEL - SLED.tongue, g.at], to: [SLED.long / 2, PANEL, g.at + g.wide] },
    { name: 'Patin, butée', from: [-end, top, CIRCULAR.sole], to: [end, top + thick, CIRCULAR.sole + wide] },
  ]
  for (const k of [-1, 1]) {
    const span = (a: number, b: number) => [Math.min(k * a, k * b), Math.max(k * a, k * b)]
    const [a, b] = span(end, end + wide)
    out.push({ name: 'Patin, cale', from: [a, top, SLED.from], to: [b, top + thick, SLED.to] })
    const [c, d] = span(end - SLED.tip, end - SLED.tip + SLED.claw)
    for (const z of SLED.rows) out.push({ name: 'Patin, griffe', from: [c, top + thick, z - wide / 2], to: [d, top + 3 * thick, z + wide / 2] })
  }
  return out.map((p) => ({ ...p, from: [p.from[0] + x, p.from[1], p.from[2]], to: [p.to[0] + x, p.to[1], p.to[2]] }))
}
/** Sa place sur la planche d'exemple : origine, et angle autour de la verticale. */
export const guidePlace = (l: Layout, trial = TRIALS[0]) => ({ at: [l.prop, plankBox(l).to[1], trial.at] as P3, turn: (-trial.turn * Math.PI) / 180 })
/** Un point du guide, dans le repère de l'établi. */
export const fromGuide = (l: Layout, [x, y, z]: P3, trial = TRIALS[0]): P3 => {
  const { at, turn } = guidePlace(l, trial)
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  return [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c]
}
/** Ses deux serre-joints, les mêmes que les autres : dans les deux coins entre le côté de la planche et le bord de derrière du guide, hors du passage du moteur. Chaque bras coupe le coin en deux. */
export const guideClamps = (l: Layout, trial = TRIALS[0]) => {
  const plank = plankBox(l, trial)
  const angle = (trial.turn * Math.PI) / 180
  return [-1, 1].map((k) => {
    const x = (k < 0 ? plank.from : plank.to)[0]
    // sur le bord de derrière du guide, à l'aplomb du côté de la planche
    const s = (x - l.prop + GUIDE.wide * Math.sin(angle)) / Math.cos(angle)
    const corner = fromGuide(l, [s, 0, GUIDE.wide], trial)
    const half = (Math.PI / 2 - k * angle) / 2
    /** Vers où vont les bras : vers la planche et vers le trait. */
    const way = [-k * Math.sin(half), -Math.cos(half)]
    return { at: [corner[0] - way[0] * 2, 0, corner[2] - way[1] * 2] as P3, turn: Math.atan2(-way[0], -way[1]), top: plank.to[1] + PANEL, low: plank.from[1] }
  })
}
/** À couper : le guide dans du MDF de 15, le reste dans des tasseaux, sauf la plaque, dans son contreplaqué de 3. */
export const guideBoards = () => [{ name: 'Guide de scie', long: GUIDE.to - GUIDE.from, wide: GUIDE.wide + GUIDE.trim }]
export const guideSticks = () => [
  { name: 'Patin, languette, à refendre', length: SLED.long },
  { name: 'Patin, butée', length: CIRCULAR.long },
  ...[1, 2].map(() => ({ name: 'Patin, cale', length: SLED.to - SLED.from })),
  ...Array.from({ length: 8 }, () => ({ name: 'Patin, griffe, demi-épaisseur', length: SLED.claw })),
]
/** Poids du guide seul (kg). */
export const guideWeight = () => ((GUIDE.to - GUIDE.from) * (GUIDE.wide * PANEL - GUIDE.groove.wide * GUIDE.groove.deep) * 750) / 1e9
/**
 * Leur rangement, à la demande de l'utilisateur. Le guide : couché sur H14 et H16, son idée, sous la caisse à copeaux, entre les poutres basses de devant et de derrière ; il entre en biais, le bout gauche d'abord.
 * Le patin, enlevé de la scie, posé dessus, sa languette dans la rainure, à sa demande : le guide est assez reculé pour qu'il passe devant lui, par en dessous.
 * `mid` : le milieu du guide ; `front` : son bord de devant.
 */
export const STAND = { mid: -40, front: -272 }
export const guideStored = (l: Layout) => {
  const beams = l.pieces.filter((p) => p.name === 'Poutre basse de côté' && p.from[0] < STAND.mid + GUIDE.to && p.to[0] > STAND.mid - GUIDE.to && p.to[0] < STAND.mid + 550 && p.from[0] > STAND.mid - 550)
  const long = GUIDE.to - GUIDE.from
  const guide: P3 = [STAND.mid - long / 2 - GUIDE.from, beams[0].to[1], STAND.front - GUIDE.wide]
  const sled: P3 = [STAND.mid, guide[1], guide[2]]
  return {
    beams, guide, sled,
    guideBox: { name: 'Guide de scie, rangé', from: [guide[0] + GUIDE.from, guide[1], guide[2]], to: [guide[0] + GUIDE.to, guide[1] + PANEL, STAND.front] } as PropPart,
    sledBox: { name: 'Patin de la scie, rangé', from: [sled[0] - SLED.long / 2, sled[1] + PANEL, sled[2] + SLED.from], to: [sled[0] + SLED.long / 2, sled[1] + PANEL + SLED.plate + 3 * SLED.strip[1] + 17, sled[2] + SLED.to] } as PropPart,
  }
}
