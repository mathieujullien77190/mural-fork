/**
 * Implantation du portique (mm). Repère du mur : x vers la droite, y vers le bas depuis le haut du mur, z vers soi (0 = le mur).
 * Tout part d'ici : la vue 3D, la simulation, les coupes, le G-code et les contrôles.
 */

/** Profilé V 20 × 40, en barres de 2 m. */
export const BAR = 2000
/** Trait de scie (mm). */
const KERF = 4

/** Profondeurs, du mur vers soi : début et fin de chaque couche. */
export const Z = {
  rail: [0, 20],
  beltX: [22, 28],
  plateX: [31, 37],
  mast: [37, 57],
  beltY: [59, 65],
  platePen: [68, 71],
} as const

/** Chariots des rails : plaque de bois, centrée sur le montant. */
export const CARRIAGE = { width: 140, height: 88 } as const
/** Moteur NEMA 17 : carré de 42 mm, corps de 23, axe de 21. À gauche du montant ; `front` et `frontPen` : place (z) de sa face, calée pour que l'axe ne touche ni le rail ni le montant. */
export const MOTOR = { size: 42, body: 23, shaft: 21, x: -42, front: 42, frontPen: 69.5 } as const
/** Chariot du feutre : plaque du kit, couchée. */
export const PEN_PLATE = { width: 127, height: 88 } as const
/** Feutre, à droite de la plaque. */
export const PEN = { x: 76, radius: 8, length: 140, lift: 5 } as const
export const WHEEL = { radius: 12, width: 10.2 } as const
/** Contrepoids : acier rond, à gauche du montant. */
export const WEIGHT = { x: -82, z: 74, radius: 12.5, length: 90 } as const
/** Renvoi de la cordelette du contrepoids, porté par le chariot du haut. */
export const SHEAVE = { x: -68.5, radius: 13.5, y: 60 } as const
export const BOARD = { x: 65, width: 80, height: 110 } as const

/** Axe du rail du haut sous le plafond, et axe du rail du bas au-dessus du sol. */
const TOP = 70
const FLOOR = 150
/** Rail plus court que le mur, de chaque côté. */
const RAIL_GAP = 10
/** Bout de rail pris par l'attache de la courroie et le contact de fin de course. */
const RAIL_END = 40
/** Le feutre reste à cette distance du bord droit du mur. */
const EDGE = 50
/** Jeu entre deux pièces qui se croisent. */
const CLEAR = 5

export const MIN_WALL = { width: 1000, height: 1200 } as const

export interface Layout {
  wall: { width: number; height: number }
  rail: { x: number; length: number; top: number; bottom: number }
  mast: { y: number; length: number }
  /** Axes du renvoi et de la poulie de la courroie du feutre. */
  belt: { top: number; bottom: number }
  /** Zone que le feutre atteint. */
  area: { x: number; y: number; width: number; height: number }
}

export const layout = (width: number, height: number): Layout => {
  const rail = { x: RAIL_GAP, length: width - 2 * RAIL_GAP, top: TOP, bottom: height - FLOOR }
  const half = CARRIAGE.width / 2
  const first = rail.x + RAIL_END + half
  const last = Math.min(rail.x + rail.length - RAIL_END - half, width - EDGE - PEN.x)
  const reach = MOTOR.size / 2 + CLEAR + PEN_PLATE.height / 2
  const y = rail.top + reach
  return {
    wall: { width, height },
    rail,
    mast: { y: 30, length: height - 130 },
    belt: { top: 60, bottom: height - 75 },
    area: { x: first + PEN.x, y, width: last - first, height: rail.bottom - reach - y },
  }
}

/** Haut du contrepoids quand le feutre est à la hauteur `y` : l'un monte, l'autre descend. */
export const weightTop = (l: Layout, y: number) => SHEAVE.y + 25 + (l.area.y + l.area.height - y)

/** Plus grand dessin qui tient, centré. `ratio` : hauteur ÷ largeur. */
export const fitDrawing = (l: Layout, ratio: number, wanted = Infinity) => {
  const width = Math.floor(Math.min(wanted, l.area.width, l.area.height / ratio))
  const height = width * ratio
  return { x: l.area.x + (l.area.width - width) / 2, y: l.area.y + (l.area.height - height) / 2, width, height }
}

/** Morceaux d'un profilé plus long qu'une barre. */
export const pieces = (length: number): number[] => {
  const out = Array.from({ length: Math.floor(length / BAR) }, () => BAR)
  const rest = Math.round(length % BAR)
  return rest ? [...out, rest] : out
}

/** Plan de coupe : ce qu'on prend dans chaque barre de 2 m (les plus longs morceaux d'abord). */
export const cutPlan = (l: Layout): number[][] => {
  const all = [l.rail.length, l.rail.length, l.mast.length].flatMap(pieces).sort((a, b) => b - a)
  const bars: number[][] = []
  const used = (bar: number[]) => bar.reduce((n, v) => n + v + KERF, 0)
  for (const p of all) {
    const bar = bars.find((b) => used(b) + p <= BAR)
    if (bar) bar.push(p)
    else bars.push([p])
  }
  return bars
}

/** Courroie à couper (mm) : une par rail, tour de poulie et attaches compris ; une boucle le long du montant. */
export const beltCuts = (l: Layout) => ({ rail: l.rail.length + 90, mast: Math.ceil(2 * (l.belt.bottom - l.belt.top) + 32 + 40) })
