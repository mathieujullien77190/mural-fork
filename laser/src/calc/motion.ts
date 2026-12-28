import type { Path, Point } from '#lib/path'
import { AREA, PULLEY } from './layout.ts'

/** Réglages de la machine : les mêmes que `firmware/config.yaml` (contrôlé par `npm run check`). */
export const MACHINE = {
  stepsPerMm: 1600 / PULLEY.perTurn,
  /** Déplacement laser éteint (mm/s), et accélération (mm/s²). */
  moveSpeed: 150,
  acceleration: 800,
} as const

/**
 * Coupe du contreplaqué, 60 W, 100 % : épaisseur → passes et vitesse de chaque passe (mm/min).
 * 12 mm : un essai indépendant (6 mm/s, une passe). Les autres : estimés autour de cet essai et des chiffres du fabricant. À refaire avec des chutes.
 */
export const CUTS = [
  { thick: 3, passes: 1, speed: 1400 },
  { thick: 5, passes: 1, speed: 900 },
  { thick: 10, passes: 1, speed: 420 },
  { thick: 12, passes: 1, speed: 330 },
  { thick: 15, passes: 2, speed: 400 },
] as const
export type Cut = (typeof CUTS)[number]
export const cutOf = (thick: number): Cut => CUTS.find((c) => c.thick === thick) ?? CUTS[CUTS.length - 1]

/** Durée d'un trajet droit, de l'arrêt à l'arrêt (s). */
export const rapid = (d: number): number => {
  const { moveSpeed: v, acceleration: a } = MACHINE
  return d < (v * v) / a ? 2 * Math.sqrt(d / a) : d / v + v / a
}

/** Une découpe : ses contours fermés, dans l'ordre : les trous d'abord, sinon la pièce bouge avant qu'ils soient faits. */
export interface Job {
  id: string
  label: string
  note: string
  contours: Point[][]
}
const rect = (x: number, y: number, w: number, h: number, r = 0): Point[] => {
  if (!r) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]
  const out: Point[] = []
  for (const [cx, cy, a] of [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]])
    for (let i = 0; i <= 8; i++) out.push([cx + r * Math.cos(((a + i * 11.25) * Math.PI) / 180), cy + r * Math.sin(((a + i * 11.25) * Math.PI) / 180)])
  return [...out, out[0]]
}
const circle = (x: number, y: number, r: number): Point[] => Array.from({ length: 73 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 36), y + r * Math.sin((i * Math.PI) / 36)])

/** Travaux d'exemple, sur une plaque de 1600 × 800 : [0, 0] est son coin arrière gauche. */
export const JOBS: Job[] = [
  {
    id: 'etagere', label: 'Étagère emboîtée, plaque entière', note: 'Deux côtés de 740 × 280 mm à mi-bois et trois tablettes de 900 × 250.',
    contours: [
      ...[20, 320].flatMap((x) => [130, 380, 630].map((y) => rect(x + 110, y, 60, 15.2))),
      ...[20, 320].map((x) => rect(x, 30, 280, 740, 30)),
      ...[30, 285, 540].map((y) => rect(640, y, 900, 235, 12)),
    ],
  },
  {
    id: 'tabouret', label: 'Tabouret rond', note: 'Assise de 320 mm et deux pieds croisés.',
    contours: [
      ...[[-60, -7.6, 120, 15.2], [-7.6, -60, 15.2, 120]].map(([a, b, w, h]) => rect(200 + a, 200 + b, w, h)),
      circle(200, 200, 160),
      ...[400, 800].map((x, i): Point[] => {
        const [w, h, m] = [340, 420, 170]
        const notch: Point[] = i ? [[x + m + 7.6, 100], [x + m + 7.6, 310], [x + m - 7.6, 310], [x + m - 7.6, 100]] : []
        const low: Point[] = i ? [] : [[x + m - 7.6, 100 + h], [x + m - 7.6, 310], [x + m + 7.6, 310], [x + m + 7.6, 100 + h]]
        return [[x + 40, 100], ...[...notch].reverse(), [x + w - 40, 100], [x + w, 100 + h], [x + w - 80, 100 + h], ...[...low].reverse(), [x + 80, 100 + h], [x, 100 + h], [x + 40, 100]]
      }),
    ],
  },
  {
    id: 'essai', label: 'Carrés d’essai', note: 'La première chose à faire avec chaque nouveau bois.',
    contours: [0, 1, 2, 3].flatMap((i) => [circle(70 + i * 90, 70, 12), rect(40 + i * 90, 40, 60, 60)]),
  },
]
/** Plaque dessinée : son coin arrière gauche sur les lames. */
export const SHEET_AT = { x: (AREA.x[0] + AREA.x[1]) / 2 - 800, z: -400 } as const

export interface LaserPath extends Path {
  /** Passe en cours (depuis 1) pour arriver à chaque point ; 0 : laser éteint. */
  pass: number[]
}
/** Trajet du point du laser, en coordonnées de la machine (x, z). */
export const buildPath = (job: Job, cut: Cut): LaserPath => {
  const home: Point = [AREA.x[0], AREA.z[1]]
  const p: LaserPath = { x: [home[0]], y: [home[1]], time: [0], down: [false], ink: 0, pass: [0] }
  const push = ([x, y]: Point, dt: number, pass: number) => {
    p.x.push(x)
    p.y.push(y)
    p.time.push(p.time[p.time.length - 1] + dt)
    p.down.push(pass > 0)
    p.pass.push(pass)
  }
  const go = (to: Point) => {
    const d = Math.hypot(to[0] - p.x[p.x.length - 1], to[1] - p.y[p.y.length - 1])
    if (d) push(to, rapid(d), 0)
  }
  for (const c of job.contours) {
    const pts = c.map(([x, y]): Point => [SHEET_AT.x + x, SHEET_AT.z + y])
    go(pts[0])
    for (let pass = 1; pass <= cut.passes; pass++)
      pts.slice(1).forEach((q, i) => {
        const d = Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])
        push(q, d / (cut.speed / 60), pass)
        p.ink += d
      })
  }
  go(home)
  return p
}
