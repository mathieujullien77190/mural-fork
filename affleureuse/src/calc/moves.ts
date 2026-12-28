import { FENCE, LIFT } from './layout.ts'

// Ce qui bouge sur la table, et ce qui est permis : la fraise ne doit jamais toucher la butée ni son protecteur.

export interface Pose {
  height: number
  fence: number
}
/** Fraise au ras de la table, butée à mi-course : la machine au repos. */
export const REST: Pose = { height: 0, fence: 40 }
/** Sous le protecteur, la fraise passe jusqu'à `low` ; au-dessus, la butée doit être plus loin que `fence`. */
export const GUARD = { low: 17, fence: 76 } as const
/** Vitesses montrées (mm/s) : plus vite que les vrais moteurs, pour ne pas attendre. */
export const SHOWN = { height: 25, fence: 50 } as const

/** Protecteur et cales de côté, réglés à la main dans leurs fentes : de combien ils descendent ou montent. */
export const BLOCKS = { protecteur: { min: -20, max: 35 }, presseurs: { min: -20, max: 30 } } as const

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const clampPose = (p: Pose): Pose => ({ height: clamp(p.height, LIFT.home, LIFT.max), fence: clamp(p.fence, FENCE.min, FENCE.home) })
/** Jusqu'où monte la fraise sous le protecteur ; baissé sur la table, il se pose sur une fraise au ras : c'est le zéro. */
const under = (raise: number): number => Math.max(0, GUARD.low + raise)
/** Pourquoi cette position est interdite ; vide si elle est permise. `raise` : protecteur remonté d'autant. */
export const refusal = ({ height, fence }: Pose, raise = 0): string => {
  if (height > LIFT.work && fence < FENCE.clear) return `Refusé : au-dessus de ${LIFT.work} mm, la pince toucherait la butée. Recule-la d’abord à ${FENCE.clear} mm.`
  if (height > under(raise) && fence < GUARD.fence) return `Refusé : la fraise toucherait le protecteur. Garde-la sous ${under(raise)} mm, ou recule la butée à ${GUARD.fence} mm.`
  return ''
}
/** Trajet sans rien toucher : pour monter, la butée d'abord ; pour descendre, la fraise d'abord. */
export const route = (from: Pose, to: Pose): Pose[] => (to.height > from.height ? [{ height: from.height, fence: to.fence }, to] : [{ height: to.height, fence: from.fence }, to])
/** Avance vers `to` pendant `seconds`. */
export const step = (from: Pose, to: Pose, seconds: number): Pose => {
  const go = (a: number, b: number, v: number) => a + clamp(b - a, -v * seconds, v * seconds)
  return { height: go(from.height, to.height, SHOWN.height), fence: go(from.fence, to.fence, SHOWN.fence) }
}
/** Tout en haut, butée reculée : pour changer de fraise. */
export const CHANGE: Pose = { height: LIFT.max, fence: FENCE.clear }
