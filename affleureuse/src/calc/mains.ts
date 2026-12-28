import type { Vec } from './bolts.ts'
import { BENCH, NICHE } from './layout.ts'
import { EXIT, STOP_AT, STRIP } from './plates.ts'

// Le 230 V : mur → arrêt d'urgence → multiprise → affleureuse et chargeur de la carte. Rien à câbler, que des fiches. Rien n'est relié à la carte.

/** Interrupteur du commerce, cotes de l'annonce : 70 × 110 × 60. Pattes et presse-étoupes estimés sur photo. `y` : son milieu. */
export const STOP = { width: 70, height: 110, depth: 60, y: (STOP_AT.top + STOP_AT.bottom) / 2, z: STOP_AT.z, glands: 12 } as const
/** Chargeur USB-C dans la prise du haut : taille courante, à vérifier. `z` : son milieu. */
const face = NICHE.back - STRIP.depth
export const CHARGER = { x: STRIP.x, y: STRIP.outlets[0], width: 55, height: 48, depth: 30, z: face - 15 } as const
/** Petit chargeur du téléphone, dans la prise du milieu. À part de l'autre : un chargeur à deux sorties peut baisser la tension de la carte quand on branche le téléphone. */
export const CUBE = { x: STRIP.x, y: STRIP.outlets[1] - 2.5, width: 40, height: 34, depth: 34, z: face - 17 } as const
/** Fiche de l'affleureuse, dans la prise du bas ; `end` : d'où sort son câble. */
export const PLUG = { x: STRIP.x, y: STRIP.outlets[2], radius: 18, length: 34, end: face - 34 } as const
/** Fiche de la multiprise dans la prise de l'interrupteur, le long du côté droit (z, de la prise à la fiche). */
export const JOIN = { x: 243, y: -215, radius: 23, front: -115, middle: -165, back: -205 } as const
/** Surplus du câble de la multiprise, enroulé dans le caisson, contre le bas du dos. */
export const SLACK = { at: [0, -313, -319] as Vec, radius: 27, turns: 4 } as const

export interface Mains {
  label: string
  r: number
  /** Longueur du câble vendu, fiche comprise (mm), et de ce qui est enroulé. */
  length: number
  coiled: number
  way: Vec[]
}
const gland = STOP.y - STOP.height / 2 - 18
const mid = STOP.z + STOP.depth / 2
const low = BENCH + 5
export const MAINS: Mains[] = [
  { label: 'Câble vers le mur, 230 V', r: 3.7, length: 1000, coiled: 0, way: [[STOP_AT.x - STOP.glands, gland, mid], [STOP_AT.x - STOP.glands, gland - 13, mid - 10], [225, -240, 100], [251, -260.2, 60], [251, -260.2, -175], [251, -276, -300], [238, -278, -318], [EXIT, -278, -318], [EXIT, -339, -318], [EXIT, -339, -352], [EXIT, low, -400], [EXIT, low, -480]] },
  { label: 'Prise de l’arrêt d’urgence, 230 V', r: 3.7, length: 500, coiled: 0, way: [[STOP_AT.x + STOP.glands, gland, mid], [STOP_AT.x + STOP.glands, gland - 12, mid - 10], [251, -228, 105], [251, -211.2, 60], [251, -211.2, -70], [JOIN.x, JOIN.y, JOIN.front]] },
  {
    label: 'Câble de la multiprise, 230 V', r: 3.3, length: 1500, coiled: 2 * Math.PI * SLACK.radius * SLACK.turns,
    way: [[JOIN.x, JOIN.y, JOIN.back], [JOIN.x, JOIN.y, JOIN.back - 14], [JOIN.x, -298, JOIN.back - 14], [236, -309.6, -268], [205, -309.6, -310], [120, -309.6, -310], [50, SLACK.at[1], SLACK.at[2]], [SLACK.at[0] + SLACK.radius, SLACK.at[1], SLACK.at[2]]],
  },
  { label: 'Câble de la multiprise, côté prises', r: 3.3, length: 1500, coiled: 0, way: [[SLACK.at[0], SLACK.at[1] + SLACK.radius, SLACK.at[2]], [125, -286, -306], [STRIP.x, -286, -262], [STRIP.x, STRIP.bottom, -254]] },
]
