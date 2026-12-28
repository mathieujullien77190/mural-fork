import { FENCE, LIFT } from './layout.ts'

// Ce qui bouge sur la table, et ce qui est permis : la fraise ne doit jamais toucher la butée ni son protecteur.

export interface Pose {
  height: number
  fence: number
}
/** Fraise au ras de la table, butée à mi-course : la machine au repos. */
export const REST: Pose = { height: 0, fence: 40 }
/** Sous le protecteur, la fraise passe jusqu'à `low` ; au-dessus, la butée doit être plus loin que `fence`. */
export const GUARD = { low: 17, fence: 46 } as const
/** Vitesses montrées (mm/s) : plus vite que les vrais moteurs, pour ne pas attendre. */
export const SHOWN = { height: 25, fence: 50 } as const

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const clampPose = (p: Pose): Pose => ({ height: clamp(p.height, LIFT.home, LIFT.max), fence: clamp(p.fence, FENCE.min, FENCE.home) })
/** Pourquoi cette position est interdite ; vide si elle est permise. */
export const refusal = ({ height, fence }: Pose): string => {
  if (height > LIFT.work && fence < FENCE.clear) return `Refusé : au-dessus de ${LIFT.work} mm, la pince toucherait la butée. Recule-la d’abord à ${FENCE.clear} mm.`
  if (height > GUARD.low && fence < GUARD.fence) return `Refusé : la fraise toucherait le protecteur. Garde-la sous ${GUARD.low} mm, ou recule la butée à ${GUARD.fence} mm.`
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

/** Démonstration du zéro. `placed` : plaque et pince en place ; `live` : le courant passe. */
export interface Lesson {
  title: string
  text: string
  seconds: number
  from: number
  to: number
  placed: boolean
  live: boolean
}
const LOW = LIFT.home
export const LESSON: Lesson[] = [
  { title: 'Tout est rangé', text: 'La plaque et la pince dorment dans le bandeau. Affleureuse débranchée, la fraise est descendue sous la table.', seconds: 4, from: LOW, to: LOW, placed: false, live: false },
  { title: 'Tu poses la plaque et la pince', text: 'La plaque sur l’anneau, au-dessus de la fraise. La pince bleue sur la queue de la fraise. Le courant ne passe pas : la fraise ne touche pas la plaque.', seconds: 6, from: LOW, to: LOW, placed: true, live: false },
  { title: 'La fraise monte doucement', text: 'Toujours pas de contact : la carte continue de monter.', seconds: 5, from: LOW, to: 0, placed: true, live: false },
  { title: 'Contact !', text: 'La pointe touche la plaque. Le courant passe : carte, fil bleu, pince, fraise, plaque, fil noir, carte. La carte arrête le moteur et retient : ici, c’est zéro.', seconds: 7, from: 0, to: 0, placed: true, live: true },
  { title: 'Tu retires tout', text: 'Range la plaque et la pince, puis seulement rebranche l’affleureuse. La carte sait maintenant à quelle hauteur est la pointe.', seconds: 4, from: 0, to: 0, placed: false, live: false },
]
export const lessonAt = (time: number): { index: number; height: number } | null => {
  let start = 0
  for (const [index, l] of LESSON.entries()) {
    if (time < start + l.seconds) return { index, height: l.from + ((l.to - l.from) * (time - start)) / l.seconds }
    start += l.seconds
  }
  return null
}
