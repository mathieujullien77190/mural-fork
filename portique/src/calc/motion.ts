import type { Point } from '../../../commun/hatch.ts'

/** Réglages de la machine : les mêmes que `firmware/config.yaml` (contrôlé par `npm run check`). */
export const MACHINE = {
  /** Poulie de 16 dents au pas de 2 mm. */
  perTurn: 32,
  /** 200 pas, au 1/8 : interrupteurs des pilotes sur OFF. */
  stepsPerTurn: 1600,
  /** Vitesses (mm/s) et accélération (mm/s²). */
  drawSpeed: 100,
  moveSpeed: 200,
  acceleration: 500,
  /** Écart toléré dans un virage (mm) : fixe le ralentissement aux coins. */
  junction: 0.05,
  /** Monter ou descendre le feutre (s). */
  penTime: 0.35,
} as const

/** Le trajet du feutre, point par point (mm, repère du mur). */
export interface Path {
  x: number[]
  y: number[]
  /** Heure d'arrivée au point (s). */
  time: number[]
  /** Vrai : le trait qui arrive à ce point est dessiné. */
  down: boolean[]
  /** Longueur dessinée (mm). */
  ink: number
}

/** Points plus serrés que ça (mm) : fondus. */
const MERGE = 0.3
export const thin = (s: Point[]): Point[] => {
  const out = [s[0]]
  s.forEach((p, i) => {
    const q = out[out.length - 1]
    const d = Math.hypot(p[0] - q[0], p[1] - q[1])
    if (d >= MERGE || (i === s.length - 1 && d > 0)) out.push(p)
  })
  return out
}

/** Durée de chaque segment d'une ligne parcourue d'un trait : départ et arrivée à l'arrêt, ralentie dans les virages comme par le programme. */
export const durations = (pts: Point[], speed: number): number[] => {
  const a = MACHINE.acceleration
  const n = pts.length - 1
  const len = Array.from({ length: n }, (_, i) => Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]))
  const v2 = new Array<number>(n + 1).fill(0)
  for (let i = 1; i < n; i++) {
    const cos = ((pts[i + 1][0] - pts[i][0]) * (pts[i][0] - pts[i - 1][0]) + (pts[i + 1][1] - pts[i][1]) * (pts[i][1] - pts[i - 1][1])) / (len[i] * len[i - 1])
    const s = Math.sqrt(Math.max(0, 0.5 * (1 + cos))) // sinus du demi-angle entre les deux traits
    v2[i] = s > 0.99999 ? speed ** 2 : Math.min(speed ** 2, (a * MACHINE.junction * s) / (1 - s))
  }
  for (let i = n - 1; i > 0; i--) v2[i] = Math.min(v2[i], v2[i + 1] + 2 * a * len[i])
  for (let i = 1; i < n; i++) v2[i] = Math.min(v2[i], v2[i - 1] + 2 * a * len[i - 1])
  return len.map((d, i) => {
    const [from, to] = [Math.sqrt(v2[i]), Math.sqrt(v2[i + 1])]
    const top = Math.min(speed, Math.sqrt(a * d + (v2[i] + v2[i + 1]) / 2))
    const ramps = (2 * top ** 2 - v2[i] - v2[i + 1]) / (2 * a)
    return (2 * top - from - to) / a + Math.max(0, d - ramps) / top
  })
}

/** Enchaîne les traits depuis le point de départ, puis y revient. */
export const buildPath = (strokes: Point[][], home: Point): Path => {
  const p: Path = { x: [home[0]], y: [home[1]], time: [0], down: [false], ink: 0 }
  const push = ([x, y]: Point, dt: number, down: boolean) => {
    p.x.push(x)
    p.y.push(y)
    p.time.push(p.time[p.time.length - 1] + dt)
    p.down.push(down)
  }
  const here = (): Point => [p.x[p.x.length - 1], p.y[p.y.length - 1]]
  const move = (to: Point) => {
    if (Math.hypot(to[0] - here()[0], to[1] - here()[1]) > 0) push(to, durations([here(), to], MACHINE.moveSpeed)[0], false)
  }
  for (const stroke of strokes) {
    if (stroke.length < 2) continue
    const pts = thin(stroke)
    if (pts.length < 2) continue
    move(pts[0])
    push(pts[0], MACHINE.penTime, false)
    durations(pts, MACHINE.drawSpeed).forEach((dt, i) => {
      push(pts[i + 1], dt, true)
      p.ink += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
    })
    push(here(), MACHINE.penTime, false)
  }
  move(home)
  return p
}

/** Où en est le feutre à l'heure `t` : position, et indice du dernier point atteint. */
export const pathAt = (p: Path, t: number) => {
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
