import { NEMA17 } from '#lib/hardware'
import { FENCE, PLY, ROUTER, SCREW } from './layout.ts'
import { mass } from './plates.ts'

/** Pas du moteur : 200 par tour, coupés en 8 par les pilotes. */
export const STEPS_PER_MM = (200 * 8) / SCREW.lead
/** Vitesse des réglages (mm/min). */
export const SPEED = { height: 300, fence: 600 } as const
/** Frottement laiton sur acier : graissé et secoué, puis presque à sec. */
export const FRICTION = { low: 0.1, high: 0.2 } as const

/** Efforts et précision, en N et mm. */
export const forces = () => {
  const lead = Math.atan(SCREW.lead / (Math.PI * 7)) // filet moyen de 7 mm
  const slip = Math.atan(FRICTION.low)
  // patins, écrou, vis : 0,45 kg
  const moved = ROUTER.mass + mass('chariot') + 0.45
  // le moteur donne environ 60 % de son couple à ces vitesses ; pire frottement
  const torque = NEMA17.torque * 0.6
  const push = torque / (3.5 * Math.tan(lead + Math.atan(FRICTION.high)))
  // butée poussée au milieu par la pièce : poutre tenue aux deux bras ; seule la semelle compte, 50 mm à l'ouverture,
  // et une seule de ses deux couches : l'autre est coupée au droit d'un joint
  const [load, span, E] = [50, 2 * 301, 6000]
  const inertia = (PLY * 50 ** 3) / 12
  return {
    leadAngle: (lead * 180) / Math.PI,
    slipAngle: (slip * 180) / Math.PI,
    moved,
    weight: moved * 9.81,
    push,
    step: 1 / STEPS_PER_MM,
    bend: (load * span ** 3) / (48 * E * inertia),
    load,
    fenceTravel: FENCE.max - FENCE.min,
  }
}
/** Vitesse du bord de la fraise (m/s). */
export const rim = (bit: number) => (Math.PI * bit * ROUTER.rpm) / 60000
