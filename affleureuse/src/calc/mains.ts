import { rounded } from '#lib/hardware'
import type { Vec } from './bolts.ts'
import { BENCH, NICHE } from './layout.ts'
import { EXIT, REEL, STOP_AT, STRIP } from './plates.ts'

// Le 230 V : mur → arrêt d'urgence → multiprise → affleureuse et chargeur de la carte. Rien à câbler, que des fiches. Rien n'est relié à la carte.

/** Interrupteur du commerce, cotes de l'annonce : 70 × 110 × 60. Pattes et presse-étoupes estimés sur photo. `y` : son milieu. */
export const STOP = { width: 70, height: 110, depth: 60, y: (STOP_AT.top + STOP_AT.bottom) / 2, z: STOP_AT.z, glands: 12 } as const
const face = NICHE.back - STRIP.depth
/** Chargeur USB-C de la carte (Trust Orva 65 W), dans la prise du haut : cotes de l'annonce, moins ce qui entre dans la prise. Son port est au bout. `z` : son milieu. */
export const CHARGER = { x: STRIP.x, y: STRIP.outlets[0], width: 36, height: 36, depth: 40, z: face - 20 } as const
/** Chargeur du téléphone (Belkin 20 W), dans la prise du milieu. À part de l'autre : un chargeur à deux sorties peut baisser la tension de la carte quand on branche le téléphone. */
export const CUBE = { x: STRIP.x, y: STRIP.outlets[1], width: 35.6, height: 31.5, depth: 35, z: face - 17.5 } as const
/** Adaptateur coudé au bout de chaque chargeur, sinon la fiche toucherait le couvercle : `out`, ce qu'il dépasse ; `reach`, de l'axe du chargeur au bout de la fiche du câble, vers la gauche. Tailles lues sur la photo. */
export const ELBOW = { out: 14, thick: 11, reach: 52 } as const
/** D'où part le câble d'un chargeur. */
export const portOf = (c: { x: number; y: number; z: number; depth: number }): Vec => [c.x - ELBOW.reach, c.y, c.z - c.depth / 2 - ELBOW.out + ELBOW.thick / 2]
/** Fiche de l'affleureuse, dans la prise du bas ; `end` : d'où sort son câble. */
export const PLUG = { x: STRIP.x, y: STRIP.outlets[2], radius: 18, length: 34, end: face - 34 } as const
/** Fiche de la multiprise dans la prise de l'interrupteur, le long du côté droit (z, de la prise à la fiche). */
export const JOIN = { x: 243, y: -215, radius: 23, front: -115, middle: -165, back: -205 } as const
/** Surplus du câble de la multiprise, enroulé dans le caisson, contre le bas du dos. */
export const SLACK = { at: [0, -313, -319] as Vec, radius: 27, turns: 6 } as const

/** Rallonge, prise dans la fiche du câble de l'arrêt d'urgence, couchée dans le caisson : x de ses deux bouts, axe. `turns` : tours sur l'enrouleur, vers le noyau puis en revenant. */
export const EXTENSION = { start: -84, end: -174, y: -307, z: -290, r: 4.3, length: 3000, turns: [3.5, 3] } as const

export interface Mains {
  label: string
  r: number
  /** Longueur du câble vendu, fiche comprise (mm), et de ce qui est enroulé. */
  length: number
  coiled: number
  way: Vec[]
}
/** Départ des deux câbles : 6 mm dans leur passe-câble, dans son axe. Ils en sortent droits, puis tournent. */
const gland = STOP.y - STOP.height / 2 - 12
/** Rayon de leurs virages. */
export const TURN = 20
const mid = STOP.z + STOP.depth / 2
const low = BENCH + 5
export const MAINS: Mains[] = [
  { label: 'Câble vers le mur, 230 V', r: 3.7, length: 1000, coiled: 0, way: [[STOP_AT.x - STOP.glands, gland, mid], [STOP_AT.x - STOP.glands, -282, mid], [251, -260.2, 72], [251, -260.2, 40], [251, -260.2, -175], [251, -276, -300], [238, -278, -318], [70, -278.5, -318], [-30, -278.5, -312], [-62, -307, -290], [EXTENSION.start, EXTENSION.y, EXTENSION.z]] },
  { label: 'Prise de l’arrêt d’urgence, 230 V', r: 3.7, length: 500, coiled: 0, way: [[STOP_AT.x + STOP.glands, gland, mid], [STOP_AT.x + STOP.glands, -262, mid], [251, -211.2, 72], [251, -211.2, 20], [243, -218, 14], [243, -290, 10], [243, -290, -18], [243, -218, -22], [251, -211.2, -30], [251, -211.2, -60], [JOIN.x, JOIN.y, JOIN.front + 22], [JOIN.x, JOIN.y, JOIN.front]] },
  {
    label: 'Câble de la multiprise, 230 V', r: 3.3, length: 1500, coiled: Math.PI * (2 * SLACK.radius - 6.6) * SLACK.turns,
    way: [[JOIN.x, JOIN.y, JOIN.back], [JOIN.x, JOIN.y, JOIN.back - 14], [JOIN.x, -298, JOIN.back - 14], [222, -309.6, -262], [210, -309.6, -310], [120, -309.6, -310], [50, SLACK.at[1], SLACK.at[2]], [SLACK.at[0] + SLACK.radius, SLACK.at[1], SLACK.at[2]]],
  },
  { label: 'Câble de la multiprise, côté prises', r: 3.3, length: 1500, coiled: 0, way: [[SLACK.at[0], SLACK.at[1] + SLACK.radius, SLACK.at[2]], [125, -286, -306], [STRIP.x, -286, -262], [STRIP.x, STRIP.bottom, -254]] },
]

/** Rallonge : de sa prise, elle sort sous le dos, s'enroule à plat vers le noyau, revient sur une deuxième couche, puis pend vers le mur. Elle ne se croise jamais. */
export const extension = (): Vec[] => {
  const { r, turns: [inward, outward] } = EXTENSION
  const pitch = 2 * r + 0.3
  const least = REEL.core + r + 0.3
  const wide = least + pitch * inward
  const layers = [-345 - r - 0.4, -345 - 3 * r - 0.9]
  const steps = 48
  const spiral = Array.from({ length: Math.round((inward + outward) * steps) + 1 }, (_, i): Vec => {
    const t = i / steps
    const radius = t < inward ? wide - pitch * t : least + pitch * (t - inward)
    // passe d'une couche à l'autre au ras du noyau, en un quart de tour
    const k = Math.max(0, Math.min(1, (t - inward + 0.125) * 4))
    const a = Math.PI - 2 * Math.PI * t
    return [REEL.x + radius * Math.cos(a), REEL.y + radius * Math.sin(a), layers[0] + (layers[1] - layers[0]) * k * k * (3 - 2 * k)]
  })
  const out = spiral[spiral.length - 1]
  return [
    ...rounded([[EXTENSION.end, EXTENSION.y, EXTENSION.z], [EXIT, EXTENSION.y, EXTENSION.z], [EXIT, -338, -310], [EXIT, -338, layers[0]], [REEL.x - wide, REEL.y - 80, layers[0]], spiral[0]], 14, 10),
    ...spiral.slice(1),
    ...rounded([out, [out[0], -300, layers[1]], [out[0], low, -400], [out[0], low, -480]], 20, 10).slice(1),
  ]
}
