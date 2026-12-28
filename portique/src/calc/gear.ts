/** Pignon et crémaillère du feutre : kit en laiton du commerce, module 0,5, flancs à 20°. Tout en mm, dans le plan [x, z] du mécanisme. */
const MODULE = 0.5
const TEETH = 30
const PITCH = Math.PI * MODULE
const ANGLE = (20 * Math.PI) / 180
/** Hauteur d'une dent au-dessus et au-dessous du cercle primitif. */
const [ABOVE, BELOW] = [MODULE, 1.25 * MODULE]
export const GEAR = { radius: (MODULE * TEETH) / 2, tip: (MODULE * TEETH) / 2 + ABOVE, width: 5, hub: 5.75, hubLength: 5, bore: 3 } as const
/** Crémaillère : largeur, et du dos à sa ligne primitive. */
export const RACK = { width: 5, height: 9.5 } as const

const inv = (a: number) => Math.tan(a) - a

/** Contour du pignon, centré ; une dent pointe dans la direction `phase`. Flancs en développante de cercle. */
export const pinionOutline = (phase: number): [number, number][] => {
  const base = GEAR.radius * Math.cos(ANGLE)
  const root = GEAR.radius - BELOW
  /** Demi-largeur d'une dent (angle) à ce rayon. */
  const half = (r: number) => Math.PI / (2 * TEETH) + inv(ANGLE) - inv(Math.acos(Math.min(1, base / r)))
  const radii = [root, ...Array.from({ length: 9 }, (_, i) => base + ((GEAR.tip - base) * i) / 8)]
  return Array.from({ length: TEETH }, (_, k) => {
    const middle = phase + (2 * Math.PI * k) / TEETH
    const at = (r: number, side: number): [number, number] => [r * Math.cos(middle + side * half(r)), r * Math.sin(middle + side * half(r))]
    return [...radii.map((r) => at(r, -1)), ...radii.toReversed().map((r) => at(r, 1))]
  }).flat()
}

/** Milieu de la première dent d'une crémaillère de cette longueur, ses dents entières étant centrées dessus. */
const firstTooth = (length: number) => {
  const n = Math.floor((length - PITCH / 2 - 2 * BELOW * Math.tan(ANGLE)) / PITCH)
  return { n: n + 1, from: (length - n * PITCH) / 2 }
}
/** Contour de la crémaillère : dos en `back`, ligne primitive en `line`, dents vers les x croissants. */
export const rackOutline = (length: number, back: number, line: number): [number, number][] => {
  const { n, from } = firstTooth(length)
  const [low, high] = [PITCH / 4 + BELOW * Math.tan(ANGLE), PITCH / 4 - ABOVE * Math.tan(ANGLE)]
  const teeth = Array.from({ length: n }, (_, k) => from + k * PITCH).flatMap((z): [number, number][] => [[line - BELOW, z - low], [line + ABOVE, z - high], [line + ABOVE, z + high], [line - BELOW, z + low]])
  return [[back, 0], [line - BELOW, 0], ...teeth, [line - BELOW, length], [back, length]]
}
/** Direction d'une dent du pignon pour qu'elle tombe dans un creux. `at` : hauteur de son axe le long de la crémaillère, placée du côté des x négatifs. */
export const meshPhase = (length: number, at: number) => Math.PI - (firstTooth(length).from + PITCH / 2 - at) / GEAR.radius
/** Angle dont le pignon tourne quand la crémaillère avance de `lift` (autour de l'axe y du mécanisme). */
export const pinionTurn = (lift: number) => lift / GEAR.radius
