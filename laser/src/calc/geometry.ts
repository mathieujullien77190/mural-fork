import { DRIVE, HEAD_DRIVE, IDLER, MOUNT, PULLEY } from './layout.ts'
import type { Point } from './sheets.ts'

/** Contours calculés : courroies, planches et plaques. */
const arc = (cx: number, cz: number, r: number, from: number, to: number, n = 20): Point[] => Array.from({ length: n + 1 }, (_, i) => {
  const a = ((from + ((to - from) * i) / n) * Math.PI) / 180
  return [cx + r * Math.cos(a), cz + r * Math.sin(a)]
})
/** Ligne moyenne de la courroie sur un renvoi : elle le touche par son dos. */
const R1 = IDLER.radius + 0.7
/** Angle (degrés) où la courroie quitte le premier renvoi pour la poulie. */
export const LEAVE = (() => {
  const [dx, dz] = [DRIVE.spread, -DRIVE.off]
  return (Math.atan2(dz, dx) + Math.acos((R1 + PULLEY.radius) / Math.hypot(dx, dz))) * (180 / Math.PI)
})()
/** Dents en prise sur la poulie. */
export const teethIn = () => ((180 - 2 * LEAVE) / 360) * PULLEY.teeth
/** Courroie autour des deux renvois et de la poulie, depuis l'axe de la poutre, longeron avant : [x, z]. */
export const omega = (): Point[] => {
  const [x, z] = [DRIVE.x, DRIVE.z]
  return [
    ...arc(x - DRIVE.spread, z + DRIVE.off, R1, 90, LEAVE),
    ...arc(x, z, PULLEY.radius, 180 + LEAVE, 360 - LEAVE, 32),
    ...arc(x + DRIVE.spread, z + DRIVE.off, R1, 180 - LEAVE, 90),
  ]
}
export const OMEGA_ENDS = [DRIVE.x - DRIVE.spread, DRIVE.x + DRIVE.spread] as const
/** Boucle de la tête, dents en dedans, fermée. */
export const headLoop = (): Point[] => {
  const line = [...arc(0, HEAD_DRIVE.z, PULLEY.radius, 0, 180, 24), ...arc(0, -HEAD_DRIVE.z, PULLEY.radius, 180, 360, 24)]
  return [...line, line[0]]
}
/** Plaque du module, vue de face : [z, y depuis le dessous du module], lumières comprises. */
export const mountSlots = () => MOUNT.slots.flatMap((y) => [-47, 47].map((z) => ({ z, y: y + MOUNT.below, length: MOUNT.slot, width: 6.4 })))
