/**
 * Le robot pendu à ses deux courroies : longueurs, inclinaison, efforts.
 * Même modèle que le programme d'origine (src/movement.cpp et KinematicModel.md de nikivanov/mural), sans ses arrondis.
 * Repère du mur (mm) : origine au clou gauche, x vers la droite, y vers le bas. Angles en radians, forces en newtons.
 */

/** Valeurs écrites en dur dans le programme de Mural (src/movement.h, commit d3048a6). */
export const FIRMWARE = {
  /** Diamètre d'enroulement de départ ; réglable dans son interface. */
  pulleyDiameter: 10.14926,
  /** Milieu de la poulie au mur. */
  pulleyToWall: 41,
  /** Entre les axes des deux poulies. */
  axisDistance: 89.5,
  /** De la ligne des axes au centre de gravité. */
  axisToMass: 10,
  /** Masse du robot (kg). */
  mass: 0.55,
  /** Allongement de la courroie (mm par mm et par newton). */
  stretch: 5e-5,
  stepsPerTurn: 200 * 8,
  /** Vitesses (pas/s) : dessin, déplacement à vide. */
  printSpeed: 650,
  moveSpeed: 2000,
  /** Longueur de courroie, robot rentré contre ses vis de butée. */
  homed: 40,
  /** Point de départ : distance sous le haut de l'image. */
  homeY: 350,
  /** Marges d'origine, en part de la distance entre clous. Celles du robot : `MARGINS`. */
  topMargin: 0.25,
  sideMargin: 0.2,
} as const

/**
 * Marges choisies pour ce robot : dessin plus haut et plus large que d'origine.
 * Elles doivent être les mêmes dans le programme (`safeYFraction` et `safeXFraction` de src/movement.h, voir docs/logiciel.md).
 */
export const MARGINS = { top: 0.15, side: 0.15 } as const

export const GRAVITY = 9.81

export interface Robot {
  pulleyDiameter: number
  pulleyToWall: number
  axisDistance: number
  axisToMass: number
  mass: number
  stretch: number
}

export interface State {
  /** Inclinaison ; positive : le robot penche à droite. */
  tilt: number
  /** Tensions des courroies. */
  left: number
  right: number
  /** Longueurs de courroie à dérouler. */
  leftLength: number
  rightLength: number
}

/** Points de contact des courroies sur les poulies, vus du stylo. */
const contacts = (r: Robot, x: number, y: number, g: number) => {
  const q = r.pulleyDiameter / (2 * Math.SQRT2)
  const s = (r.axisDistance - 2 * q) / 2
  const [c, n] = [Math.cos(g), Math.sin(g)]
  return { xl: x - (s * c - q * n), yl: y - (s * n + q * c), xr: x + (s * c + q * n), yr: y + (s * n - q * c), s, mass: r.axisToMass + q }
}

const at = (r: Robot, nails: number, x: number, y: number, g: number) => {
  const p = contacts(r, x, y, g)
  const a = Math.atan2(p.yl, p.xl)
  const b = Math.atan2(p.yr, nails - p.xr)
  const weight = r.mass * GRAVITY
  const left = (weight * Math.cos(b)) / Math.sin(a + b)
  const right = (weight * Math.cos(a)) / Math.sin(a + b)
  // couple total : nul quand le robot est au repos
  const torque = p.s * Math.sin(b + g) * right - p.s * Math.sin(a - g) * left + p.mass * Math.sin(g) * weight
  return { ...p, left, right, torque }
}

/** État du robot, stylo au point (x, y) du mur, clous écartés de `nails`. */
export const solve = (r: Robot, nails: number, x: number, y: number): State => {
  // le couple croît avec l'inclinaison : dichotomie
  let lo = -Math.PI / 3
  let hi = Math.PI / 3
  for (let i = 0; i < 44; i++) {
    const mid = (lo + hi) / 2
    if (at(r, nails, x, y, mid).torque > 0) hi = mid
    else lo = mid
  }
  const tilt = (lo + hi) / 2
  const e = at(r, nails, x, y, tilt)
  const length = (dx: number, dy: number, force: number) => Math.hypot(dx, dy, r.pulleyToWall) / (1 + r.stretch * force)
  return { tilt, left: e.left, right: e.right, leftLength: length(e.xl, e.yl, e.left), rightLength: length(nails - e.xr, e.yr, e.right) }
}

/** Où va vraiment le stylo quand le programme croit commander (x, y) : `real` est le vrai robot, `believed` celui que le programme suppose. */
export const landing = (believed: Robot, real: Robot, believedNails: number, realNails: number, x: number, y: number): [number, number] => {
  const want = solve(believed, believedNails, x, y)
  // le programme compte des tours de poulie : un autre diamètre déroule une autre longueur
  const ratio = real.pulleyDiameter / believed.pulleyDiameter
  const [l, r] = [want.leftLength * ratio, want.rightLength * ratio]
  let [u, v] = [x, y]
  for (let i = 0; i < 12; i++) {
    const f = (a: number, b: number) => {
      const s = solve(real, realNails, a, b)
      return [s.leftLength - l, s.rightLength - r]
    }
    const e = f(u, v)
    if (Math.hypot(...e) < 1e-7) break
    const h = 0.01
    const [ex, ey] = [f(u + h, v), f(u, v + h)]
    const [a, b, c, d] = [(ex[0] - e[0]) / h, (ey[0] - e[0]) / h, (ex[1] - e[1]) / h, (ey[1] - e[1]) / h]
    const det = a * d - b * c
    u -= (d * e[0] - b * e[1]) / det
    v -= (a * e[1] - c * e[0]) / det
  }
  return [u, v]
}

/** Zone de dessin que le programme déduit de la distance entre clous. `top` : marge du haut à l'essai. */
export const drawingArea = (nails: number, top: number = MARGINS.top) => ({ x: MARGINS.side * nails, y: top * nails, width: (1 - 2 * MARGINS.side) * nails })

/** Distance entre clous pour un dessin de cette largeur : un nombre entier de millimètres, comme dans le programme. */
export const nailsFor = (width: number) => Math.round(width / (1 - 2 * MARGINS.side))

/** Déformation du dessin (mm) : plus grand écart entre points voulus et obtenus, décalage d'ensemble retiré. */
export const distortion = (believed: Robot, real: Robot, believedNails: number, realNails: number, height: number): number => {
  const area = drawingArea(believedNails)
  const gaps: [number, number][] = []
  for (let i = 0; i <= 4; i++)
    for (let j = 0; j <= 4; j++) {
      const x = area.x + (area.width * i) / 4
      const y = area.y + (height * j) / 4
      const [u, v] = landing(believed, real, believedNails, realNails, x, y)
      gaps.push([u - x, v - y])
    }
  const mean = (k: 0 | 1) => gaps.reduce((s, g) => s + g[k], 0) / gaps.length
  const [mx, my] = [mean(0), mean(1)]
  return Math.max(...gaps.map((g) => Math.hypot(g[0] - mx, g[1] - my)))
}

/** Nouveau diamètre de poulie à saisir : le robot devait dérouler `asked` mm, on en mesure `measured`. */
export const calibrated = (current: number, asked: number, measured: number): number => (current * measured) / asked
