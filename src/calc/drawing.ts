import { drawingArea, FIRMWARE, MARGINS, nailsFor, solve, type Robot } from './kinematics.ts'
import type { Point } from './wood.ts'

/** Le trajet du stylo, point par point, dans le repère du mur (mm, origine au clou gauche, y vers le bas). */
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

/** Pas maximal entre deux points (mm) : les courroies ne changent pas de longueur en ligne droite. */
const STEP = 5
/** Points plus serrés que ça (mm) : fondus. */
const MERGE = 0.3

/** Marge entre un clou et le bord du mur (mm), et mur à garder libre sous le stylo : bas du robot et câble. */
export const NAIL_MARGIN = 50
export const UNDER_PEN = 145

/** Plus grand dessin qui tient sur un mur (mm), marges du programme comprises. `ratio` : hauteur ÷ largeur du dessin. */
export const largestWidth = (wallWidth: number, wallHeight: number, ratio: number, top: number = MARGINS.top): number => {
  const inner = 1 - 2 * MARGINS.side
  const room = wallHeight - NAIL_MARGIN - UNDER_PEN
  const nails = Math.min(wallWidth - 2 * NAIL_MARGIN, room / (top + inner * ratio), (room - FIRMWARE.homeY) / top)
  return Math.max(0, Math.floor((nails * inner) / 10) * 10)
}

/** Longueur d'une courroie achetée (mm), une par côté. */
export const BELT_ROLL = 5000
/** Bout libre (mm) : tour de poulie, guide, boucle et de quoi tirer. */
const BELT_SPARE = 200

/** Courroie à prévoir de chaque côté (mm), bout libre compris, pour un dessin de `height` mm de haut. */
export const beltNeeded = (robot: Robot, nails: number, height: number, top: number = MARGINS.top): number => {
  const area = drawingArea(nails, top)
  const steps = [0, 0.25, 0.5, 0.75, 1]
  const states = steps.flatMap((i) => steps.map((j) => solve(robot, nails, area.x + area.width * i, area.y + height * j)))
  states.push(solve(robot, nails, nails / 2, area.y + FIRMWARE.homeY))
  return Math.max(...states.flatMap((s) => [s.leftLength, s.rightLength])) + BELT_SPARE
}

/** Plus grand dessin faisable sur ce mur avec `belt` mm de courroie par côté (mm), et ce qui empêche d'aller plus loin. `ratio` : hauteur ÷ largeur du dessin. */
export const bestDrawing = (wallWidth: number, wallHeight: number, ratio: number, top: number = MARGINS.top, belt: number = BELT_ROLL) => {
  const onWall = largestWidth(wallWidth, wallHeight, ratio, top)
  const enough = (width: number) => beltNeeded(FIRMWARE, nailsFor(width), width * ratio, top) <= belt
  // en centimètres : le besoin en courroie croît avec la largeur
  let [lo, hi] = [0, onWall / 10 + 1]
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (enough(mid * 10)) lo = mid
    else hi = mid
  }
  const width = lo * 10
  const nails = nailsFor(width)
  const limit: 'belt' | 'width' | 'height' = width < onWall ? 'belt' : largestWidth(1e5, wallHeight, ratio, top) > onWall ? 'width' : 'height'
  return { width, height: width * ratio, nails, y: drawingArea(nails, top).y, limit }
}

/** Vitesse des courroies (mm/s) pour un nombre de pas par seconde. */
export const beltSpeed = (stepsPerSecond: number) => (stepsPerSecond / FIRMWARE.stepsPerTurn) * Math.PI * FIRMWARE.pulleyDiameter

/** Enchaîne les traits (mm, repère du mur) depuis le point de départ, puis y revient. La courroie qui bouge le plus donne la durée de chaque pas. */
export const buildPath = (strokes: Point[][], nails: number, home: Point): Path => {
  const p: Path = { x: [home[0]], y: [home[1]], time: [0], down: [false], ink: 0 }
  let last = solve(FIRMWARE, nails, ...home)
  const go = ([x, y]: Point, down: boolean, force = false) => {
    const [x0, y0] = [p.x[p.x.length - 1], p.y[p.y.length - 1]]
    const d = Math.hypot(x - x0, y - y0)
    if (d === 0 || (d < MERGE && !force)) return
    const n = Math.ceil(d / STEP)
    const speed = beltSpeed(down ? FIRMWARE.printSpeed : FIRMWARE.moveSpeed)
    for (let i = 1; i <= n; i++) {
      const [u, v] = [x0 + ((x - x0) * i) / n, y0 + ((y - y0) * i) / n]
      const s = solve(FIRMWARE, nails, u, v)
      const pull = Math.max(Math.abs(s.leftLength - last.leftLength), Math.abs(s.rightLength - last.rightLength))
      p.x.push(u)
      p.y.push(v)
      p.down.push(down)
      p.time.push(p.time[p.time.length - 1] + pull / speed)
      last = s
    }
    if (down) p.ink += d
  }
  for (const s of strokes) {
    if (s.length < 2) continue
    go(s[0], false, true)
    s.slice(1).forEach((q, i) => go(q, true, i === s.length - 2))
  }
  go(home, false, true)
  return p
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
