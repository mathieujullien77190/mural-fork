// Trajet d'un stylo dans le temps. Aucune dépendance : sert aussi aux contrôles, hors navigateur.

/** Point [x, y]. */
export type Point = [number, number]

/** Le trajet du stylo, point par point, dans le repère du mur (mm, y vers le bas). */
export interface Path {
  x: number[]
  y: number[]
  /** Heure d'arrivée au point (s). */
  time: number[]
  /** Vrai : le trait qui arrive à ce point est dessiné ; faux : stylo levé. */
  down: boolean[]
  /** Longueur dessinée (mm). */
  ink: number
}

/** Points plus serrés que ça (mm) : fondus. */
export const MERGE = 0.3
/** Retire les points trop serrés d'un trait ; garde le premier et le dernier. */
export const thin = (stroke: Point[]): Point[] => {
  const out = [stroke[0]]
  stroke.forEach((p, i) => {
    const q = out[out.length - 1]
    const d = Math.hypot(p[0] - q[0], p[1] - q[1])
    if (d >= MERGE || (i === stroke.length - 1 && d > 0)) out.push(p)
  })
  return out
}

/** Où en est le stylo à l'heure `t` : position, et indice du dernier point atteint. */
export const pathAt = (p: Path, t: number): { x: number; y: number; down: boolean; index: number } => {
  let [lo, hi] = [0, p.time.length - 1]
  if (t >= p.time[hi]) return { x: p.x[hi], y: p.y[hi], down: false, index: hi }
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (p.time[mid] <= t) lo = mid
    else hi = mid
  }
  const span = p.time[hi] - p.time[lo]
  const k = span > 0 ? Math.max(0, t - p.time[lo]) / span : 0
  return { x: p.x[lo] + (p.x[hi] - p.x[lo]) * k, y: p.y[lo] + (p.y[hi] - p.y[lo]) * k, down: p.down[hi], index: lo }
}
