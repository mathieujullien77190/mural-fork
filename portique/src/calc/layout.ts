/**
 * Implantation du portique (mm). Repère du mur : x vers la droite, y vers le bas depuis le haut du mur, z vers soi (0 = le mur).
 * Tout part d'ici : la vue 3D, la simulation, les coupes, le G-code et les contrôles.
 */

import { NEMA17 } from '#lib/hardware'

/** Profilé V 20 × 40, coupé sur mesure par le vendeur : plus long morceau livré. C'est le choix de la liste d'achats. */
export const BAR = 4180
/** Longueurs de barre possibles : celles des lots, bout à bout, et le sur-mesure. */
export const BARS = [500, 1000, 1500, 2000, BAR] as const
/** Pas de morceau plus court : il faut la place des raccords. */
const SHORTEST = 150
/** Trait de scie (mm). */
const KERF = 4

/** Profondeurs, du mur vers soi : début et fin de chaque couche. */
export const Z = {
  rail: [0, 20],
  beltX: [22, 28],
  plateX: [31, 37],
  mast: [37, 57],
  beltY: [59, 65],
  platePen: [72, 75],
} as const

/** Chariots des rails : plaque de bois de 6 mm (2 couches de 3 ou une plaque épaisse), centrée sur le montant. */
export const CARRIAGE = { width: 156, height: 88 } as const
/** Moteurs, à gauche du montant ; `front` et `frontPen` : place (z) de leur face, calée pour que l'axe ne touche pas le rail et que la poulie tienne devant. */
export const MOTOR = { ...NEMA17, x: -42, front: 46, frontPen: 74 } as const
/** Chariot du feutre : plaque en alu du kit de roues, 127 × 88 × 3 mm, couchée. */
export const PEN_PLATE = { width: 127, height: 88 } as const
/** Feutre : rayon, longueur, course du servo ; `slack` : ce que les anneaux avancent de plus une fois la pointe au mur, rattrapé par les ressorts. Son tube, comme celui de la V1. */
export const PEN = { radius: 8.25, tube: 10.4, length: 114, lift: 8, slack: 3 } as const
/** Le feutre, depuis le milieu du chariot : juste à droite de la plaque. `reach` : du feutre au bord droit de ses planches ; `z` : hauteur du pignon ; `turn` : quarts de tour du mécanisme, qui passe au-dessus de la plaque ; `axis` : sa lettre dans le G-code. */
export const HOLDER = { x: 76, reach: 16, z: 90.1, turn: 2, axis: 'Z' } as const
/** Changement de couleur : le chariot vient à cette hauteur au-dessus du sol (mm), à portée de main. */
export const CHANGE_HEIGHT = 1300
export const WHEEL = { radius: 12, width: 10.2 } as const
/** Roues du chariot du feutre : dans les trous de la plaque du commerce (mm depuis son milieu). Celles de gauche sont sur excentrique. */
export const PEN_WHEELS = [[-29.85, -30.32], [29.85, -30.32], [-29.85, 30.32], [29.85, 30.32]] as const
/** Anneau à visser M5 du commerce : rayon intérieur et rayon du fil, du centre au début du filetage, filetage. */
export const EYE = { inner: 5, wire: 2.25, neck: 15.5, thread: 36 } as const
/** Ressort de traction du commerce : longueur libre et la plus grande permise, crochets compris ; `posed` : feutre posé sur un mur plat. */
export const SPRING = { free: 20, max: 36.8, posed: 27 } as const
/** Contrepoids : acier rond, à gauche du montant. */
export const WEIGHT = { x: -87.95, z: 86.5, radius: 12.5, length: 80 } as const
/** Fil tendu entre les deux chariots des rails, derrière le contrepoids : il l'empêche de se balancer. Profondeur (z), et places sous l'axe de chaque rail. */
export const LEAD = { z: 62, top: 15, bottom: 34 } as const
/** Pièce ronde et fixe où glisse la cordelette, portée par le chariot du haut : rayon au fond de la gorge, et des joues. Un brin tombe sur le chariot du feutre, l'autre au milieu du contrepoids. */
export const SHEAVE = { x: -68.9, radius: 18.05, flange: 21.05, y: 60, depth: 9 } as const
/**
 * Prises de la carte, relevées sur sa CAO : [x, y] depuis son milieu (mm, y vers le bas). Moteurs : 2B, 2A, 1A, 1B de gauche à droite.
 * `contacts` : la broche du signal, puis la masse juste au-dessus. `servo` : TTL S, puis 5 V et masse de la prise Probe. Jamais TTL V : 12/24 V.
 */
export const SOCKETS = {
  motors: { X: -34.25, Y1: -20.7, Z: 6.4, y: -30.7, step: 2.5 },
  contacts: { Z: 28.95, Y: 35.2, X: 41.45, signal: -18.9, ground: -21.4 },
  servo: [[28.65, -29.6], [22.7, -23.9], [22.7, -21.4]],
  power: [-25.3, 37.2],
} as const
/** Milieu de la carte, à droite du montant. */
export const BOARD_X = 73.5
/**
 * Coque de la carte, depuis le milieu de la carte (mm, y vers le bas) : dehors de ses quatre parois debout, de 3 mm.
 * `back` : fond, contre les équerres ; `lift` : appuis sous la carte, 2 couches ; `high` : du dessous de la carte au haut des parois.
 * `combs` : places des deux peignes qui tiennent les câbles droits.
 */
export const SHELL = { left: -49, right: 49, top: -39, bottom: 41.5, back: 60.5, lift: 6, high: 22, combs: [-5, 32], feet: [[-41, -31], [41, -31], [-41, 31], [41, 31]] } as const

/** Axe du rail du haut sous le plafond, et axe du rail du bas au-dessus du sol. */
const TOP = 70
const FLOOR = 150
/** Côtés du cadre : une barre debout contre les bouts des deux rails, large de 40 mm, et sa place avant le bord du mur. */
export const SIDE = { width: 40, gap: 10 } as const
/** Rail plus court que le mur, de chaque côté. */
const RAIL_GAP = SIDE.gap + SIDE.width
/** Bout de rail pris par l'attache de la courroie et le contact de fin de course. */
const RAIL_END = 40
/** Jeu entre deux pièces qui se croisent. */
const CLEAR = 5

/** Première machine : cinq barres de 2 m, sans coupe ni raccord, et la place qu'elles prennent sur le mur. Les textes et `config.yaml` la suivent. */
export const START = { width: 2100, height: 2130, bar: 2000 } as const
export const MIN_WALL = { width: 1000, height: 1200 } as const

export interface Layout {
  /** Longueur des barres achetées. */
  bar: number
  wall: { width: number; height: number }
  rail: { x: number; length: number; top: number; bottom: number }
  mast: { y: number; length: number }
  /** Axes du renvoi et de la poulie de la courroie du feutre. */
  belt: { top: number; bottom: number }
  /** Où va le milieu du chariot du feutre. */
  travel: { x: number; y: number; width: number; height: number }
  /** Zone que le feutre atteint. */
  area: { x: number; y: number; width: number; height: number }
}

export const layout = (width: number, height: number, bar: number = BAR): Layout => {
  const rail = { x: RAIL_GAP, length: width - 2 * RAIL_GAP, top: TOP, bottom: height - FLOOR }
  const half = CARRIAGE.width / 2
  const first = rail.x + RAIL_END + half
  const last = Math.min(rail.x + rail.length - RAIL_END - half, rail.x + rail.length - HOLDER.x - HOLDER.reach - CLEAR)
  const reach = 21 + CLEAR + PEN_PLATE.height / 2
  const y = rail.top + reach
  const travel = { x: first, y, width: last - first, height: rail.bottom - reach - y }
  return {
    bar,
    wall: { width, height },
    rail,
    mast: { y: 30, length: height - 130 },
    belt: { top: 60, bottom: height - 75 },
    travel,
    area: { x: first + HOLDER.x, y, width: travel.width, height: travel.height },
  }
}

/** Hauteur (y) du chariot pour changer de feutre. */
export const changeY = (l: Layout) => Math.max(l.travel.y, Math.min(l.travel.y + l.travel.height, l.wall.height - CHANGE_HEIGHT))

/** Haut du contrepoids quand le chariot du feutre est à la hauteur `y` : l'un monte, l'autre descend. */
export const weightTop = (l: Layout, y: number) => SHEAVE.y + 50 + (l.travel.y + l.travel.height - y)

/** Hauteur de l'anneau de la cordelette, au-dessus du milieu du chariot du feutre. */
export const CORD_EYE = 31.3
/** Fil de guidage, d'un chariot à l'autre. */
export const leadLength = (l: Layout) => l.rail.bottom + LEAD.bottom - l.rail.top - LEAD.top
/** Cordelette à couper, nœuds compris. */
export const cordLength = (l: Layout) => Math.ceil((l.travel.y - CORD_EYE - SHEAVE.y + Math.PI * SHEAVE.radius + weightTop(l, l.travel.y) - SHEAVE.y + 300) / 10) * 10

/** Plus grand dessin qui tient, centré. `ratio` : hauteur ÷ largeur. */
export const fitDrawing = (l: Layout, ratio: number, wanted = Infinity) => {
  const width = Math.floor(Math.min(wanted, l.area.width, l.area.height / ratio))
  const height = width * ratio
  return { x: l.area.x + (l.area.width - width) / 2, y: l.area.y + (l.area.height - height) / 2, width, height }
}

/** Morceaux d'une longueur faite de barres bout à bout. `start` : longueur du premier. */
const pieces = (length: number, bar: number, start = bar): number[] => {
  if (length <= bar) return [length]
  const out = [start]
  let left = length - start
  while (left > bar) {
    out.push(bar)
    left -= bar
  }
  if (left < SHORTEST) {
    out[out.length - 1] -= SHORTEST - left
    left = SHORTEST
  }
  return [...out, left]
}

/** Morceaux de chaque longueur, de gauche à droite ou de haut en bas. Le rail du bas commence par une demi-barre : le montant ne passe jamais sur deux joints à la fois. */
export const lengths = (l: Layout) => {
  // joints du montant loin des chariots des rails : il faut la place de la plaque d'acier
  const clear = (parts: number[]) => jointsOf(parts).every((at) => [l.rail.top, l.rail.bottom].every((r) => Math.abs(l.mast.y + at - r) > 100 + CARRIAGE.height / 2 + CLEAR))
  let start = l.bar
  while (start > SHORTEST && !clear(pieces(l.mast.length, l.bar, start))) start -= 10
  const mast = pieces(l.mast.length, l.bar, start)
  return {
    top: pieces(l.rail.length, l.bar),
    bottom: pieces(l.rail.length, l.bar, l.bar / 2),
    mast,
    // les deux côtés du cadre : comme le montant, percés ensemble
    left: mast,
    right: mast,
  }
}
/** Places des joints, depuis le début de la première barre. */
export const jointsOf = (parts: number[]): number[] => parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).reduce((n, v) => n + v, 0))
/** Plaque de bois vissée derrière chaque joint du montant : 3 couches de 3 mm. */
export const SPLINT = { width: 36, length: 200, depth: 9 } as const
/** Raccord droit : longueur, et nombre par joint, un dans chaque rainure de face. */
export const JOINER = { length: 100, perJoint: 2 } as const
export const joinerCount = (l: Layout) => JOINER.perJoint * Object.values(lengths(l)).reduce((n, p) => n + p.length - 1, 0)

/**
 * Trou de fixation dans un rail, au milieu d'une rainure de face : un seul trou rond. La tête fraisée passe par l'entrée de la
 * rainure et se pose au bord du trou, sans toucher les pentes.
 * `through` : passage de la vis de 3 mm ; `head` : sa tête ; `mouth` : entrée de la rainure ; `floor` et `flat` : profondeur
 * et largeur de son fond ; `every` : écart entre deux vis, au plus ; `plug`, `plugWidth` : cheville.
 */
export const HOLE = { through: 3.2, head: 6, mouth: 6.2, floor: 5.9, flat: 5.8, screw: 50, plug: 25, plugWidth: 5, every: 300 } as const
/** Dessus de la tête (cône à 90°) sous la face du rail. */
export const HEAD_SUNK = HOLE.floor - (HOLE.head - HOLE.through) / 2
/** Du bout de la barre au premier trou : à côté du raccord, qui entre de 50 mm. */
const HOLE_END = 65
/** Places des trous dans un morceau de rail, depuis son bout gauche ; une fois dans la rainure du haut (1), une fois dans celle du bas (-1). */
export const wallHoles = (length: number): { at: number; row: 1 | -1 }[] => {
  const span = length - 2 * HOLE_END
  const n = Math.max(1, Math.ceil(span / HOLE.every))
  return Array.from({ length: n + 1 }, (_, i) => ({ at: Math.round(HOLE_END + (span * i) / n), row: i % 2 ? -1 : 1 }))
}
export const holeCount = (l: Layout) => [...lengths(l).top, ...lengths(l).bottom].reduce((n, v) => n + wallHoles(v).length, 0)

/** Places des chevilles dans le mur. */
export const plugPlaces = (l: Layout): { x: number; y: number }[] => {
  const cut = lengths(l)
  return ([[l.rail.top, cut.top], [l.rail.bottom, cut.bottom]] as const).flatMap(([y, parts]) => {
    let x = l.rail.x
    return parts.flatMap((length) => {
      const from = x
      x += length
      return wallHoles(length).map(({ at, row }) => ({ x: from + at, y: y - row * 10 }))
    })
  })
}

/** Prise de courant : à droite du mur dessiné, et hauteur au-dessus du sol. */
export const OUTLET = { x: 130, height: 250 } as const

/** Morceaux à commander sur mesure, les plus longs d'abord : [longueur, nombre]. */
export const orderOf = (l: Layout): [number, number][] => {
  const all = Object.values(lengths(l)).flat().sort((a, b) => b - a)
  return [...new Set(all)].map((v) => [v, all.filter((o) => o === v).length])
}

/** Plan de coupe : ce qu'on prend dans chaque barre (les plus longs morceaux d'abord). */
export const cutPlan = (l: Layout): number[][] => {
  const all = Object.values(lengths(l)).flat().sort((a, b) => b - a)
  const bars: number[][] = []
  const used = (bar: number[]) => bar.reduce((n, v) => n + v + KERF, 0)
  for (const p of all) {
    const bar = bars.find((b) => used(b) + p <= l.bar)
    if (bar) bar.push(p)
    else bars.push([p])
  }
  return bars
}

/** Courroie à couper (mm) : une par rail, tour de poulie et attaches compris ; une boucle le long du montant. */
export const beltCuts = (l: Layout) => ({ rail: l.rail.length + 90, mast: Math.ceil(2 * (l.belt.bottom - l.belt.top) + 32 + 40) })
