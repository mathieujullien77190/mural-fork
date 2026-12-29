import { FENCE, GAUGE, LIFT, ROUTER } from '../../calc/layout.ts'
import { BLOCKS, type Pose } from '../../calc/moves.ts'
import { FEED, HELD, type Live } from './state.ts'

// « Trouver les zéros » : les étapes, une à la fois, et ce que la machine fait à chacune. Sans écran ni réseau : contrôlé par `scripts/check-app.mjs`.
// La hauteur : la fraise monte et touche la plaque, sous le protecteur baissé. La butée : une tige lisse de 6 mm remplace la fraise, et le bord de la plaque vient la toucher.
// Pas la queue de la fraise à la place de la tige : il faudrait la monter si haut que la pince bleue cognerait l'anneau.

/** `hauteur` : à chaque fraise ; `butee` : les deux, avec la tige, la première fois. */
export type Kind = 'hauteur' | 'butee'
/** Où en est le guide. `kind` null : pas encore choisi. `busy` : la machine bouge. */
export type Guide = { kind: Kind | null; step: number; busy: boolean }
/** `suite` : rien ne bouge ; `contact` : attend que la carte voie la plaque. */
export type Task = 'suite' | 'place' | 'contact' | 'monte' | 'avance' | 'fin'
/** `show` : ce que le dessin met en orange. */
export type Step = { title: string; lines: string[]; task: Task; button: string; busy?: string; show: 'prise' | 'fraise' | 'butee' | 'protecteur' | 'noire' | 'bleue' | 'molettes' }

const step = (title: string, task: Task, show: Step['show'], button: string, lines: string[], busy?: string): Step => ({ title, task, show, button, lines, busy })
const UNPLUG = step('Débranche l’affleureuse', 'suite', 'prise', 'C’est débranché', ['Sa fiche à elle, sur la multiprise. Pas la table : ses moteurs doivent marcher.'])
const PLACE = step('Fais de la place', 'place', 'butee', 'Mettre en place', ['Rien sur la table, anneau bien en place.', 'Desserre de deux tours les deux molettes derrière la butée.', 'Retire tes mains : la machine va bouger.'], 'Elle descend, puis la butée se place…')
const wires = (what: string): Step[] => [
  step('Baisse le protecteur', 'suite', 'protecteur', 'Il est posé', [`Regarde d’abord : ${what} est sous la table.`, 'Descends-le jusqu’à la table. Laisse ses molettes desserrées.']),
  step('Pince noire sur la vis', 'suite', 'noire', 'Elle est pincée', ['Tire le fil noir de son trou, derrière à gauche.', 'Pince le bout de vis qui dépasse du protecteur.']),
  step('Essaie le contact', 'contact', 'bleue', '', ['Prends la pince bleue, sous la table.', 'Touche la plaque avec, par-dessous, à travers l’anneau.']),
  step(`Pince bleue sur ${what}`, 'monte', 'bleue', 'Trouver le zéro', ['Par-dessous, tout en bas, contre l’écrou.', 'Retire tes mains. Si le protecteur se soulève, touche Arrêter.'], 'Elle monte doucement jusqu’à la plaque…'),
]
export const STEPS: Record<Kind, Step[]> = {
  hauteur: [
    UNPLUG,
    PLACE,
    ...wires('la fraise'),
    step('Hauteur trouvée', 'fin', 'protecteur', 'Terminé', ['Pince bleue sur sa languette, sous la table.', 'Lâche la pince noire : son fil redescend tout seul.', 'Remonte le protecteur et serre ses molettes. Rien ne doit toucher la fraise.']),
  ],
  butee: [
    UNPLUG,
    step('Monte la tige de 6 mm', 'suite', 'fraise', 'Elle est montée', ['À la place de la fraise, bien droite. Elle dépasse de 4 à 6 cm.', 'Pas encore montée ? Ferme, touche « Changer la fraise », puis reviens.', 'Ne lance jamais l’affleureuse avec.']),
    PLACE,
    ...wires('la tige'),
    step('Serre le protecteur', 'avance', 'molettes', 'Trouver le zéro', ['Bien posé sur la table, serre ses deux molettes.', 'Celles de la butée restent desserrées. Retire tes mains.'], 'La butée avance doucement jusqu’à la tige…'),
    step('Butée trouvée', 'fin', 'fraise', 'Terminé', ['Enlève les deux pinces, remonte le protecteur et serre-le.', 'Retire la tige et monte ta fraise.', 'Puis refais la hauteur, avec elle.']),
  ],
}
export const current = (g: Guide): Step | null => (g.kind ? STEPS[g.kind][g.step] : null)

/** Un bout de trajet, en position de la carte : la vraie, que les zéros ne changent pas. */
export type Move = { axis: keyof Pose; to: number; command: string }
const move = (axis: keyof Pose, to: number): Move => ({ axis, to, command: `$J=G53 G21 G90 ${axis === 'height' ? 'Z' : 'X'}${to.toFixed(3)} F${axis === 'height' ? FEED.Z : FEED.X}` })
const real = (l: Live, axis: keyof Pose): number => (axis === 'height' ? l.carriage : l.fence + l.shift)
export const there = (l: Live, m: Move): boolean => Math.abs(real(l, m.axis) - m.to) < 0.02

/**
 * `under` : butée quand la plaque est au-dessus de la fraise ; `top` : le chariot ne monte pas plus haut en cherchant la plaque, assez pour une fraise sortie de 20 mm, et le protecteur peut encore se soulever ;
 * `back` : de combien on redescend ensuite ; `rod` : hauteur de la tige pour la butée ; `from` : butée au départ ; `extra` : au-delà du contact attendu ; `away` : butée à la fin.
 */
export const FIND = { under: 33, top: 21, back: 10, rod: 12, from: 74, extra: 3, away: 90, feed: 100, at: GAUGE.edge + GAUGE.pin / 2 } as const
/** Rentre la fraise d'abord : la butée passe ensuite au-dessus. */
export const place = (): Move[] => [move('height', LIFT.min), move('fence', FIND.under)]
/** Monte jusqu'à la plaque : sa face de dessous est à 0. Part toujours du bas. */
export const RISE = `G38.3 G21 G91 Z${(FIND.top - LIFT.min).toFixed(3)} F${FIND.feed} P0.000`
/** Avance jusqu'à la tige : la face de la butée est alors à la longueur de la plaque et une demi-tige de l'axe. */
export const ADVANCE = `G38.3 G21 G91 X-${(FIND.from - FIND.at + FIND.extra).toFixed(3)} F${FIND.feed} P${FIND.at.toFixed(3)}`
/** Après la plaque ; `carriage` : le chariot au contact. Avec la tige, la butée recule pour la suite. */
export const lower = (kind: Kind, carriage: number): Move[] => [move('height', Math.max(LIFT.min, carriage - FIND.back)), ...(kind === 'butee' ? [move('fence', FIND.from)] : [])]
/** La butée d'abord : la tige ne monte jamais sous la plaque. */
export const rise = (carriage: number): Move[] => [move('fence', FIND.from), move('height', carriage + FIND.rod)]
export const leave = (): Move[] => [move('fence', FIND.away), move('height', LIFT.min)]

/** Pourquoi la machine ne peut pas partir ; vide si elle peut. */
export const blocked = (l: Live, g: Guide): string => {
  if (!l.known) return 'Position inconnue : fais d’abord la prise d’origine ($H), dans la page de FluidNC.'
  if (l.mode !== 'Idle') return 'La machine bouge ou n’est pas prête.'
  if (g.kind === 'hauteur' && l.bit > ROUTER.maxBit) return `Fraise de plus de ${ROUTER.maxBit} mm : interdite sur cette affleureuse.`
  const task = current(g)?.task
  if ((task === 'place' || task === 'monte' || task === 'avance') && l.held) return HELD
  if ((task === 'monte' || task === 'avance') && l.probe) return 'La pince bleue touche encore la plaque : écarte-la.'
  return ''
}
/** Protecteur du dessin : baissé dès qu'on l'a demandé, remonté à la fin. */
export const dropped = (g: Guide): number => {
  const list = g.kind ? STEPS[g.kind] : []
  const at = list.findIndex((s) => s.show === 'protecteur')
  return at >= 0 && g.step > at && g.step < list.length - 1 ? BLOCKS.protecteur.min : 0
}
/** La butée ne sort jamais de sa course, même avec ces bornes. */
export const FITS = FIND.away <= FENCE.max && FIND.from - FIND.at + FIND.extra < 25
