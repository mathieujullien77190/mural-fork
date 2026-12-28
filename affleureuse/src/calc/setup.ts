import { FENCE, INSERT, LIFT, ROUTER, STICK, STICKS } from './layout.ts'

// Du travail voulu aux deux positions de la machine.

export type Job = 'feuillure' | 'rainure' | 'roulement'
export interface Setup {
  job: Job
  /** Diamètre de la fraise, et longueur sortie de la pince. */
  bit: number
  stick: number
  /** Hauteur de fraise au-dessus de la table : profondeur dans le bois. */
  height: number
  /** Feuillure : sa largeur. Rainure : du bord de la pièce au bord de la rainure. */
  distance: number
}
/** Profondeur la plus grande par passe (mm), pour une affleureuse. */
export const PASS = 3
/** Plus grosse fraise conseillée sur cette machine (mm). */
export const BIG = 20
export interface Position {
  height: number
  fence: number
  /** Hauteurs successives. */
  passes: number[]
  errors: string[]
  notes: string[]
}
const nb = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
const round = (v: number) => Math.round(v * 100) / 100

/** `fence` : de l'axe de la fraise à la face de la butée. */
export const solve = (s: Setup): Position => {
  const errors: string[] = []
  const notes: string[] = []
  const r = s.bit / 2
  const fence = s.job === 'feuillure' ? s.distance - r : s.job === 'rainure' ? s.distance + r : FENCE.max
  if (!(s.bit >= 1) || s.bit > 2 * INSERT.hole - 2) errors.push(`Fraise de 1 à ${2 * INSERT.hole - 2} mm : elle passe dans un anneau de ${2 * INSERT.hole} mm.`)
  else if (s.bit > ROUTER.maxBit) errors.push(`Fraise de ${ROUTER.maxBit} mm au plus : c’est écrit sur la plaque de l’affleureuse (Dmax).`)
  else if (s.bit > BIG) notes.push(`Fraise de plus de ${BIG} mm : trop grosse pour une affleureuse de 500 W à vitesse fixe. Prends-en une plus petite.`)
  if (!(s.distance >= 0)) errors.push('Distance positive ou nulle.')
  // la pince reste sous la table : au-dessus, elle toucherait le bois
  const highest = Math.min(LIFT.work, s.stick - 2)
  if (!(s.height >= 0) || s.height > highest) errors.push(`Hauteur de 0 à ${nb(highest)} mm avec ${nb(s.stick)} mm de fraise sortie.`)
  if (!(s.stick >= STICKS.least && s.stick <= STICKS.most)) errors.push(`Longueur sortie de ${STICKS.least} à ${STICKS.most} mm.`)
  const carriage = s.height + STICK - s.stick
  if (carriage < LIFT.min || carriage > LIFT.max) errors.push('Le chariot n’a pas assez de course pour cette longueur de fraise.')
  if (fence < FENCE.min || fence > FENCE.max) errors.push(`Butée hors de sa course : ${nb(fence)} mm, pour ${FENCE.min} à ${FENCE.max}.`)
  if (fence < r && s.height > FENCE.opening.height - 2) errors.push(`Contre la butée, ${FENCE.opening.height - 2} mm de haut au plus : au-dessus, la fraise touche le bord de son ouverture.`)
  if (fence < r && s.bit > 2 * FENCE.opening.half - 4) errors.push(`Contre la butée, fraise de ${2 * FENCE.opening.half - 4} mm au plus.`)
  if (s.job === 'feuillure' && s.distance > s.bit) notes.push('Feuillure plus large que la fraise : il reste une bande de bois contre la butée. Fais d’abord une passe plus étroite.')
  if (s.job === 'roulement') notes.push('Fraise à roulement : la butée se range au fond, le roulement suit le gabarit. Travaille avec une tige de départ.')
  const count = Math.max(1, Math.ceil(s.height / PASS - 1e-9))
  const passes = Array.from({ length: count }, (_, i) => round(Math.min(s.height, (i + 1) * PASS)))
  return { height: round(carriage), fence: round(fence), passes, errors, notes }
}
/** Commande pour FluidNC : X la butée, Z la hauteur de la pointe, après un zéro sur la plaque. */
export const command = (fence: number, tip: number): string => `G21 G90 G0 X${round(fence)} Z${round(tip)}`
