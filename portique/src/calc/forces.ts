import { NEMA17, PULLEY } from '#lib/hardware'
import { HOLE, type Layout } from './layout.ts'
import { MACHINE } from './motion.ts'

/** Masses estimées (kg), à peser au montage. */
export const MASS = {
  /** Profilé, par mètre : poids du lot vendu, petites pièces comprises. Pessimiste. */
  barPerMetre: 1.2,
  motor: 0.2,
  carriage: 0.25,
  board: 0.1,
  /** Chariot des quatre feutres complet, égal au contrepoids. */
  pen: 0.5,
} as const
/** Part du couple de maintien qu'on garde en mouvement. */
const MOVING = 0.5
/** Glissement de la cordelette sur la pièce ronde, bois ciré : supposé. */
const SLIDE = 0.2
/** Frottement des roues, supposé (N). */
const FRICTION = 6
/** Appui du feutre sur le mur (N). */
const PUSH = 1
/** Alu (N/mm²) et raideur du profilé 20 × 40 (mm⁴), dans son sens faible : valeur basse. */
const YOUNG = 69000
const INERTIA = 6000
/** Diamètre au fond du filet d'une vis de 3 mm : supposé. */
const CORE = 2

/** Poids, efforts et flexion pour ce mur. */
export const forces = (l: Layout) => {
  const bar = (MASS.barPerMetre * l.mast.length) / 1000
  const moving = bar + 3 * MASS.motor + 2 * MASS.carriage + MASS.board + 2 * MASS.pen
  const a = MACHINE.acceleration / 1000
  const pull = NEMA17.torque / PULLEY.radius
  // demi-tour sur une pièce fixe : un brin tire plus que l'autre
  const cord = MASS.pen * 9.81 * (Math.exp(SLIDE * Math.PI) - 1)
  const span = l.rail.bottom - l.rail.top
  const sag = (PUSH * span ** 3) / (48 * YOUNG * INERTIA)
  // au démarrage : le montant se courbe sous son propre élan et celui du feutre
  const line = (MASS.barPerMetre * a) / 1000
  const sway = (5 * line * span ** 4) / (384 * YOUNG * INERTIA) + (2 * MASS.pen * a * span ** 3) / (48 * YOUNG * INERTIA)
  // au pire, une seule vis porte tout ce qui roule, et son bout de rail ; elle plie dans le vide de la rainure arrière
  const screw = moving + (MASS.barPerMetre * HOLE.every) / 1000
  return {
    /** Charge de la vis la plus chargée (kg), et sa contrainte (N/mm²). */
    screw,
    stress: ((screw * 9.81 * HOLE.floor) / 2 / ((Math.PI * CORE ** 3) / 32)),
    /** Rail courbé entre deux vis, au passage du montant (mm). */
    dip: (screw * 9.81 * HOLE.every ** 3) / (48 * YOUNG * INERTIA),
    moving,
    /** Ce que les vis du rail du haut portent, rail compris. */
    hung: moving + (MASS.barPerMetre * l.rail.length) / 1000,
    pull,
    /** Force perdue par la cordelette qui glisse. */
    cord,
    /** Part de la force disponible en mouvement : deux moteurs pour le montant, un pour le feutre. */
    effortX: (moving * a + FRICTION) / (2 * pull * MOVING),
    effortY: (2 * MASS.pen * a + FRICTION + cord) / (pull * MOVING),
    /** Contrepoids absent : force pour tenir le feutre. */
    unbalanced: MASS.pen * 9.81,
    sag,
    sway,
  }
}
