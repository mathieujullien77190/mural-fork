import { SPEED } from './forces.ts'
import { FENCE, LIFT, STICK } from './layout.ts'
import { command, solve } from './setup.ts'

// Un travail complet, étape par étape, aux vraies vitesses des moteurs.

export interface Step {
  title: string
  /** Ce que tu fais, ou ce que fait la machine. */
  text: string
  /** Ce qui s'envoie à la carte. */
  code?: string
  /** Position au départ et à la fin (mm). */
  from: Pose
  to: Pose
  /** L'affleureuse tourne. */
  spin: boolean
  start: number
  duration: number
}
export interface Pose {
  height: number
  fence: number
}
/** Fraise au ras de la table, butée à mi-course : la machine au repos. */
export const REST: Pose = { height: 0, fence: 40 }
/** Travail montré : une feuillure de 8 mm de large et 6,5 de profondeur, fraise de 12. */
const JOB = solve({ job: 'feuillure', bit: 12, stick: STICK, height: 6.5, distance: 8 })
const mm = (v: number) => v.toLocaleString('fr-FR')

export const buildCycle = (): Step[] => {
  const steps: Step[] = []
  let pose = REST
  let time = 0
  const add = (title: string, text: string, to: Partial<Pose>, o: { code?: string; wait?: number; spin?: boolean } = {}) => {
    const next = { ...pose, ...to }
    const duration = (Math.abs(next.height - pose.height) / SPEED.height + Math.abs(next.fence - pose.fence) / SPEED.fence) * 60 + (o.wait ?? 0)
    steps.push({ title, text, code: o.code, from: pose, to: next, spin: o.spin ?? false, start: time, duration })
    pose = next
    time += duration
  }
  add('Prise d’origine : la fraise', 'Elle rentre sous la table, jusqu’à son contact.', { height: LIFT.home }, { code: '$H', wait: 0.5 })
  add('Prise d’origine : la butée', 'Elle recule au fond et se remet d’équerre sur ses deux contacts.', { fence: FENCE.home }, { wait: 0.5 })
  add('La butée se place', `Feuillure de 8 mm avec une fraise de 12 : ${mm(JOB.fence)} mm de l’axe. Serre ensuite ses deux molettes.`, { fence: JOB.fence }, { code: `G21 G90 G0 X${JOB.fence}`, wait: 2 })
  JOB.passes.forEach((z, i) => {
    add(`Passe ${i + 1} : la fraise monte`, `Affleureuse arrêtée. La pointe dépasse de ${mm(z)} mm.`, { height: z }, { code: command(JOB.fence, z), wait: 1 })
    add(`Passe ${i + 1} : coupe`, 'Interrupteur vert devant, puis bouton rouge de l’affleureuse. Pousse la pièce de droite à gauche, contre la butée. Les moteurs ne bougent pas.', {}, { wait: 6, spin: true })
  })
  add('La fraise redescend', 'Affleureuse arrêtée.', { height: 0 }, { code: 'G0 Z0', wait: 1 })
  add('Changer de fraise : la butée recule', 'Arrêt d’urgence, puis débranche la table. Desserre les molettes, retire l’anneau.', { fence: FENCE.clear }, { code: `G53 G0 X${FENCE.clear}`, wait: 2 })
  add('Changer de fraise : la pince sort', 'Elle monte au-dessus de la table : change la fraise par le dessus, table débranchée.', { height: LIFT.max }, { code: `G53 G0 Z${LIFT.max}`, wait: 4 })
  add('Retour au repos', 'Remets l’anneau, puis refais le zéro de la hauteur.', { height: REST.height }, { code: 'G53 G0 Z0', wait: 1 })
  return steps
}
export const stepAt = (steps: Step[], time: number): Step => steps.findLast((s) => time >= s.start) ?? steps[0]
/** Position à l'heure `time` : le mouvement d'abord, l'attente ensuite. */
export const poseAt = (steps: Step[], time: number): Pose => {
  const s = stepAt(steps, time)
  const move = (Math.abs(s.to.height - s.from.height) / SPEED.height + Math.abs(s.to.fence - s.from.fence) / SPEED.fence) * 60
  const k = move ? Math.min(1, Math.max(0, time - s.start) / move) : 1
  return { height: s.from.height + (s.to.height - s.from.height) * k, fence: s.from.fence + (s.to.fence - s.from.fence) * k }
}
