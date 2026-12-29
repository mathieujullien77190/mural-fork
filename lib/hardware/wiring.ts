// Bouts de câbles de la carte, des moteurs et des contacts (mm). Aucune dépendance.

export type Vec = [x: number, y: number, z: number]
/** Un bout de câble : sa fiche, et ses fils nus de chaque broche jusqu'au départ de la gaine (`grip`). */
export interface End {
  matters: readonly string[]
  pins: Vec[]
  /** Par où les fils quittent la fiche. */
  out: Vec
  grip: Vec
  plug: { at: Vec; size: Vec }
}
export const along = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
/** Bobines 2B, 2A, 1A, 1B, dans l'ordre des broches de la carte ; couleurs de la V1. */
export const COILS = ['plastique-noir', 'fil-vert', 'fil-rouge', 'fil-bleu'] as const
/** Signal, puis masse. */
export const PAIR = ['fil-bleu', 'plastique-noir'] as const

/** Prise du moteur, relevée sur sa CAO : sous la face, devant l'axe ; quatre broches servent, sur six. */
export const MOTOR_PLUG = { down: 18.3, face: 25.65, pins: [-5.3, -1, 1.1, 5.3] } as const
/** `face` : milieu de la prise ; `across` : le long des broches. */
export const motorEnd = (face: Vec, out: Vec, across: Vec, size: Vec): End => ({
  matters: COILS, pins: MOTOR_PLUG.pins.map((k) => along(along(face, out, 3.4), across, k)), out, grip: along(face, out, 15), plug: { at: along(face, out, 1), size },
})
/** Contact du commerce, sur son circuit de 27 × 18 mm : hauteur de la lame et axe des deux trous (20,1 mm d'écart, mesuré sur la photo cotée du vendeur). Sa prise : du milieu du contact au bord, et hauteur sur le circuit. */
export const CONTACT = { high: 14, holes: 10.05, edge: 14.5, plug: 4.5 } as const
export const contactEnd = (face: Vec, out: Vec, across: Vec, size: Vec): End => ({
  matters: PAIR, pins: [-2.5, 2.5].map((k) => along(along(face, out, 2.8), across, k)), out, grip: along(face, out, 10), plug: { at: along(face, out, 1), size },
})
