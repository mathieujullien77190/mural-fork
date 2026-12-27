import { BAR, type Layout } from './layout.ts'
import { MACHINE } from './motion.ts'

/** Masses estimées (kg), à peser au montage. */
export const MASS = {
  /** Profilé, par mètre : poids du lot vendu, petites pièces comprises. Pessimiste. */
  barPerMetre: 1.2,
  motor: 0.2,
  carriage: 0.25,
  board: 0.1,
  /** Chariot du feutre complet, égal au contrepoids. */
  pen: 0.35,
} as const
/** Couple de maintien d'un moteur (N·mm), et ce qu'on garde en mouvement. */
const TORQUE = 170
const MOVING = 0.5
/** Frottement des roues, supposé (N). */
const FRICTION = 6
/** Appui du feutre sur le mur (N). */
const PUSH = 1
/** Alu (N/mm²) et raideur du profilé 20 × 40 (mm⁴), dans son sens faible : valeur basse. */
const YOUNG = 69000
const INERTIA = 6000

/** Poids, efforts et flexion pour ce mur. */
export const forces = (l: Layout) => {
  const bar = (MASS.barPerMetre * l.mast.length) / 1000
  const moving = bar + 3 * MASS.motor + 2 * MASS.carriage + MASS.board + 2 * MASS.pen
  const a = MACHINE.acceleration / 1000
  const pull = TORQUE / (MACHINE.perTurn / (2 * Math.PI))
  const span = l.rail.bottom - l.rail.top
  const sag = (PUSH * span ** 3) / (48 * YOUNG * INERTIA)
  // au démarrage : le montant se courbe sous son propre élan et celui du feutre
  const line = (MASS.barPerMetre * a) / 1000
  const sway = (5 * line * span ** 4) / (384 * YOUNG * INERTIA) + (2 * MASS.pen * a * span ** 3) / (48 * YOUNG * INERTIA)
  return {
    moving,
    /** Ce que les vis du rail du haut portent, rail compris. */
    hung: moving + (MASS.barPerMetre * l.rail.length) / 1000,
    pull,
    /** Part de la force disponible en mouvement : deux moteurs pour le montant, un pour le feutre. */
    effortX: (moving * a + FRICTION) / (2 * pull * MOVING),
    effortY: (2 * MASS.pen * a + FRICTION) / (pull * MOVING),
    /** Contrepoids absent : force pour tenir le feutre. */
    unbalanced: MASS.pen * 9.81,
    sag,
    sway,
    joints: 2 * Math.ceil(l.rail.length / BAR - 1) + Math.ceil(l.mast.length / BAR - 1),
  }
}
