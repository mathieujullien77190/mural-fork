import { CASE, PLY } from './layout.ts'

// Râtelier des 12 fraises du coffret Tivoly XT606470005, queue de 6 mm. Diamètres et hauteurs : au dos du coffret.

/** Coupe d'une fraise : rayon et hauteur depuis le bas de sa tête, côté queue. */
export type Profile = [radius: number, height: number][]
export interface Cutter {
  label: string
  diameter: number
  profile: Profile
  /** Roulement au bout. */
  bearing?: boolean
  x: number
  z: number
}
/**
 * Deux tablettes percées devant, à cheval sur la traverse du bas : les queues posent sur elle. Le milieu reste libre pour passer l'affleureuse.
 * `top` : dessus de la tablette ; `bottom` : dessus de la traverse ; `hole` : un peu plus large que la queue ; `x` et `legs` : à droite, en miroir à gauche.
 */
export const RACK = { top: -285, bottom: -310, hole: 3.25, x: [93, CASE.side - 2 * PLY], z: [150, 190], legs: [120, 232] } as const
/** Longueur de queue sous la tête : ESTIMÉE, à mesurer. */
export const SHANK = 32

const straight = (d: number, h: number): Profile => [[d / 2, 0], [d / 2, h]]
/** Quart de cercle creux, de la grande largeur au roulement. */
const cove = (r: number, base: number, R: number): Profile => Array.from({ length: 13 }, (_, i) => {
  const a = (i / 12) * (Math.PI / 2)
  return [r - R * Math.sin(a), base + R * (1 - Math.cos(a))]
})
/** Doucine : creux puis bosse, de rayon `R`. */
const ogee = (d: number, h: number, R: number): Profile => {
  const r = d / 2
  const s = Array.from({ length: 13 }, (_, i): [number, number] => {
    const a = (i / 12) * (Math.PI / 2)
    return [r - 6 - R * (1 - Math.cos(a)), h - 2 * R + R * Math.sin(a)]
  })
  return [[r, 0], [r, 2], ...s, [6.35, h - R], [6.35, h]]
}
const ball: Profile = [[7.9, 0], ...Array.from({ length: 13 }, (_, i): [number, number] => [7.9 * Math.cos((i / 12) * (Math.PI / 2)), 4.8 + 7.9 * Math.sin((i / 12) * (Math.PI / 2))])]

/** De l'extérieur vers le milieu ; une grosse, une petite : elles tiennent plus serré. */
const RIGHT: Omit<Cutter, 'x' | 'z'>[] = [
  { label: 'Doucine de 35 mm', diameter: 35, profile: ogee(35, 18, 5.5), bearing: true },
  { label: 'Droite de 10 mm', diameter: 10, profile: straight(10, 20) },
  { label: 'À rainer de 32 mm', diameter: 32, profile: straight(32, 10), bearing: true },
  { label: 'Queue d’aronde de 12,7 mm', diameter: 12.7, profile: [[3.1, 0], [6.35, 13]] },
  { label: 'Chanfrein à 45° de 30 mm', diameter: 30, profile: [[15, 0], [15, 4], [6, 13]], bearing: true },
  { label: 'À gorge ronde de 15,8 mm', diameter: 15.8, profile: ball },
]
const LEFT: Omit<Cutter, 'x' | 'z'>[] = [
  { label: 'Droite de 8 mm', diameter: 8, profile: straight(8, 20) },
  { label: 'Doucine de 34,9 mm', diameter: 34.9, profile: ogee(34.9, 12.7, 4), bearing: true },
  { label: 'À affleurer de 12,7 mm', diameter: 12.7, profile: straight(12.7, 25), bearing: true },
  { label: 'Quart de rond de 31,8 mm', diameter: 31.8, profile: [[15.9, 0], ...cove(15.9, 3, 9.5), [6.4, 16]], bearing: true },
  { label: 'En V à 90° de 12,7 mm', diameter: 12.7, profile: [[6.35, 0], [6.35, 6.35], [0, 12.7]] },
  { label: 'Droite de 16 mm', diameter: 16, profile: straight(16, 20) },
]
export const CUTTERS: Cutter[] = [LEFT, RIGHT].flatMap((side, k) => side.map((c, i) => ({ ...c, x: (k ? 1 : -1) * (248 - 28 * i), z: CASE.front - PLY })))
