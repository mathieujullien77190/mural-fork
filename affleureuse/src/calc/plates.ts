import { BLOCK, BOARD_AT, CASE, FENCE, INSERT, LIFT, NUT8, PLY, RAIL, ROUTER, SWITCH, TABLE } from './layout.ts'
import { CUTTERS, RACK } from './rack.ts'

export type Point = [number, number]
/** Plan de la planche. xy : debout, face à soi ; zy : debout, de profil ; xz : à plat. */
export type Plane = 'xy' | 'zy' | 'xz'
export type Moving = 'fixe' | 'chariot' | 'butee'
/** Une planche : contour et trous dans son plan, en coordonnées de la table ; `from` : son côté le plus bas sur le troisième axe. */
export interface Plate {
  label: string
  part: string
  group: Moving
  plane: Plane
  from: number
  t: number
  outline: Point[]
  /** Trous ronds : centre, rayon. */
  round: [number, number, number][]
  slots: Point[][]
}

type Tab = [from: number, to: number, out: number]
const box = (u0: number, v0: number, u1: number, v1: number): Point[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
/** Rectangle bordé de tenons (sortie positive) et d'encoches (négative). */
const comb = (u0: number, v0: number, u1: number, v1: number, e: { bottom?: Tab[]; right?: Tab[]; top?: Tab[]; left?: Tab[] } = {}): Point[] => {
  const up = (t: Tab[] = []) => [...t].sort((a, b) => a[0] - b[0])
  const raw: Point[] = [
    [u0, v0],
    ...up(e.bottom).flatMap(([a, b, h]): Point[] => [[a, v0], [a, v0 - h], [b, v0 - h], [b, v0]]),
    [u1, v0],
    ...up(e.right).flatMap(([a, b, h]): Point[] => [[u1, a], [u1 + h, a], [u1 + h, b], [u1, b]]),
    [u1, v1],
    ...up(e.top).reverse().flatMap(([a, b, h]): Point[] => [[b, v1], [b, v1 + h], [a, v1 + h], [a, v1]]),
    [u0, v1],
    ...up(e.left).reverse().flatMap(([a, b, h]): Point[] => [[u0, b], [u0 - h, b], [u0 - h, a], [u0, a]]),
  ]
  // une encoche dans un coin repasse par le même point : on enlève les doublons
  return raw.filter((p, i) => {
    const q = raw[(i + 1) % raw.length]
    return p[0] !== q[0] || p[1] !== q[1]
  })
}
const arc = (r: number, from: number, to: number, n: number): Point[] => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(from + ((to - from) * i) / n), r * Math.sin(from + ((to - from) * i) / n)])
const both = (t: Tab[]): Tab[] => t.flatMap(([a, b, h]): Tab[] => [[a, b, h], [-b, -a, h]])
const square = (u: number, v: number, d: number, r: number): [number, number, number][] => [[u - d, v - d, r], [u + d, v - d, r], [u + d, v + d, r], [u - d, v + d, r]]
/** Le même, de l'autre côté de l'axe. */
const flip = (p: Plate, label: string): Plate => {
  const m = ([u, v]: Point): Point => [p.plane === 'zy' ? u : -u, v]
  return { ...p, label, from: p.plane === 'zy' ? -p.from - p.t : p.from, outline: p.outline.map(m), round: p.round.map(([u, v, r]) => [...m([u, v]), r]), slots: p.slots.map((s) => s.map(m)) }
}

const T = PLY
/** Dedans du caisson : entre les côtés (x), et derrière le bandeau (z). */
export const INNER = CASE.side - T
const lip = CASE.front - T
/** Faces qui portent les rails et les patins : elles ne bougent pas avec l'épaisseur. */
const [RAIL_FACE, BLOCK_FACE] = [-73, -60]
/** Devant de la plaque du chariot ; dessous du collier, au-dessus des vis des patins. */
const [FRONT, COLLAR] = [BLOCK_FACE + T, -118]
/** Dessus des porte-écrous : la bride de l'écrou s'y pose. */
export const NUT_FACE = { lift: -160, fence: -56 } as const
/** Dessus de la semelle de la butée. */
const SOLE = 1 + T
const M3 = 1.6
const M4 = 2.2
const [W, back, front, floor, under] = [TABLE.half, TABLE.back, TABLE.front, TABLE.floor, -TABLE.thick]
/** Place des tenons dans la couche du dessous du plateau. */
const SIDE_TABS: Tab[] = [[-300, -240, T], [-60, 0, T], [100, 150, T]]
const LONG_TABS: Tab[] = both([[120, 200, T]])
const BACK_TABS: Tab[] = [[-300, -240, T], [-180, -140, T]]
const railHoles = (start: number, length: number) => Array.from({ length: Math.round((length - 2 * RAIL.end) / RAIL.pitch) + 1 }, (_, i) => start + RAIL.end + i * RAIL.pitch)
export const LIFT_HOLES = railHoles(LIFT.rail.top - LIFT.rail.length, LIFT.rail.length)
export const FENCE_HOLES = railHoles(FENCE.rail.back, FENCE.rail.length)
export const INSERT_SCREWS: Point[] = [90, 210, 330].map((a) => [INSERT.screws * Math.cos((a * Math.PI) / 180), INSERT.screws * Math.sin((a * Math.PI) / 180)])
/** Contact de la hauteur : son milieu (x, z). Ceux de la butée : (x, y), à droite. */
export const LIFT_SWITCH: Point = [-77, -56]
export const FENCE_SWITCH: Point = [250, FENCE.y]
/** Serrage du collier : hauteur (au milieu de sa deuxième couche) et profondeur du boulon. */
export const CLAMP = { y: COLLAR + 1.5 * T, z: 54, half: 24 } as const
/** Boulon de blocage de la butée (z, y), et vis du protecteur (x, y). */
export const LOCK: Point = [-62, -145]
export const GUARD: Point = [56, 44]
/** Dessous de la tablette du protecteur : juste au-dessus d'une planche de 18 mm. Ses deux fentes la laissent monter ou descendre. */
export const GUARD_LOW = 20
export const COLLAR_DOWELS: Point[] = [[-70, -38], [70, -38]]

const fixed: Plate[] = [
  { label: 'Plateau, dessus', part: 'table', group: 'fixe', plane: 'xz', from: -TABLE.top, t: PLY, outline: box(-W, back, W, front), round: [[0, 0, INSERT.seat]], slots: [] },
  {
    label: 'Plateau, dessous', part: 'table', group: 'fixe', plane: 'xz', from: under, t: PLY, outline: box(-W, back, W, front),
    round: [[0, 0, INSERT.through], ...INSERT_SCREWS.map(([x, z]): [number, number, number] => [x, z, M3])],
    slots: [
      ...[-CASE.side, INNER].flatMap((x) => SIDE_TABS.map(([a, b]) => box(x, a, x + T, b))),
      ...[-345, lip].flatMap((z) => LONG_TABS.map(([a, b]) => box(a, z, b, z + T))),
      ...both([[35, 75, 0]]).map(([a, b]) => box(a, RAIL_FACE - T, b, RAIL_FACE)), ...both([[78, 78 + T, 0]]).map(([a, b]) => box(a, -135, b, -105)),
    ],
  },
  { label: 'Anneau', part: 'anneau', group: 'fixe', plane: 'xz', from: -TABLE.top, t: PLY, outline: arc(INSERT.disc, 0, 2 * Math.PI, 72).slice(0, -1), round: [[0, 0, INSERT.hole], ...INSERT_SCREWS.map(([x, z]): [number, number, number] => [x, z, M3])], slots: [] },
  {
    label: 'Dos', part: 'caisson', group: 'fixe', plane: 'xy', from: -345, t: PLY, outline: comb(-INNER, floor, INNER, under, { top: LONG_TABS, left: BACK_TABS, right: BACK_TABS }),
    round: [[0, -310, 14], ...[-41, 41].flatMap((x) => [-31, 31].map((y): [number, number, number] => [x, BOARD_AT.y + y, M3]))],
    slots: [box(-250, -110, -216, -90), box(216, -110, 250, -90)],
  },
  { label: 'Bandeau avant', part: 'caisson', group: 'fixe', plane: 'xy', from: lip, t: PLY, outline: comb(-INNER, -128, INNER, under, { top: LONG_TABS, left: [[-90, -50, T]], right: [[-90, -50, T]] }), round: [], slots: [] },
  { label: 'Traverse du bas', part: 'caisson', group: 'fixe', plane: 'xy', from: lip, t: PLY, outline: comb(-INNER, floor, INNER, -310, { left: [[-340, -320, T]], right: [[-340, -320, T]] }), round: [], slots: [] },
  { label: 'Dos du module', part: 'module-hauteur', group: 'fixe', plane: 'xy', from: -145 - T, t: PLY, outline: comb(-78 - T, -297, 78 + T, under, { left: [[-130, -90, -T], [-250, -210, -T]], right: [[-130, -90, -T], [-250, -210, -T]] }), round: [], slots: [] },
  { label: 'Tablette du palier', part: 'module-hauteur', group: 'fixe', plane: 'xz', from: LIFT.bearing - T, t: PLY, outline: box(-32, -110, 32, -45), round: [[0, LIFT.z, 4.6], [-18, LIFT.z, M4], [18, LIFT.z, M4]], slots: [] },
  { label: 'Tablette du moteur', part: 'module-hauteur', group: 'fixe', plane: 'xz', from: LIFT.motor, t: PLY, outline: box(-32, -110, 32, -45), round: [[0, LIFT.z, 11.3], ...square(0, LIFT.z, 15.5, M3)], slots: [] },
  {
    label: 'Support du contact', part: 'module-hauteur', group: 'fixe', plane: 'xz', from: LIFT.home - 224 - SWITCH.high - T, t: PLY, outline: comb(-92, RAIL_FACE, -62, -38, { bottom: [[-88, -66, T]] }),
    round: [-1, 1].map((k) => [LIFT_SWITCH[0], LIFT_SWITCH[1] + k * SWITCH.holes, M3]), slots: [],
  },
  // boîte de la carte
  { label: 'Boîte, dessus', part: 'boite', group: 'fixe', plane: 'xz', from: -136, t: PLY, outline: box(-70 - T, -391, 70 + T, -345), round: [], slots: [] },
  { label: 'Boîte, dessous', part: 'boite', group: 'fixe', plane: 'xz', from: -244 - T, t: PLY, outline: box(-70 - T, -391, 70 + T, -345), round: [], slots: [box(-50, -378, 50, -358)] },
  { label: 'Boîte, couvercle', part: 'boite', group: 'fixe', plane: 'xy', from: -391 - T, t: PLY, outline: comb(-70 - T, -244 - T, 70 + T, -136 + T, { left: [[-200, -180, -T]], right: [[-200, -180, -T]] }), round: [], slots: [...[-24, -12, 0, 12, 24].map((x) => box(x - 2.5, -225, x + 2.5, -155))] },
]
const boxSide: Plate = { label: 'Boîte, côté droit', part: 'boite', group: 'fixe', plane: 'zy', from: 70, t: PLY, outline: comb(-391, -244, -345, -136, { left: [[-200, -180, T]] }), round: [], slots: [] }

/** Fenêtre en escalier autour de l'axe des vis de la butée. */
const stepped = (steps: [number, number, number][]): Point[] => [...steps.flatMap(([a, b, h]): Point[] => [[a, FENCE.y - h], [b, FENCE.y - h]]), ...[...steps].reverse().flatMap(([a, b, h]): Point[] => [[b, FENCE.y + h], [a, FENCE.y + h]])]

const side: Plate = {
  label: 'Côté droit', part: 'caisson', group: 'fixe', plane: 'zy', from: INNER, t: PLY,
  outline: comb(-345, floor, CASE.front, under, { top: SIDE_TABS, left: BACK_TABS.map(([a, b]) => [a, b, -T]), right: [[-90, -50, -T], [-340, -320, -T]], bottom: [[-245, 80, -40]] }),
  round: FENCE_HOLES.map((z) => [z, FENCE.rail.y, M3]),
  slots: [
    // d'arrière en avant : moteur, sa tablette, accouplement, tablette du palier et palier, course de l'écrou
    stepped([[-301, -276, 21.5], [-276, -276 + T, 26], [-276 + T, FENCE.bearing - T, 23], [FENCE.bearing - T, -211, 26], [-211, 4, 22]]),
    box(LOCK[0] - FENCE.max - 4, -148.2, LOCK[0] - FENCE.min + 4, -141.8),
  ],
}
const bearingShelf: Plate = {
  label: 'Tablette du palier, droite', part: 'module-butee', group: 'fixe', plane: 'xy', from: FENCE.bearing - T, t: PLY, outline: box(236, -126, 300, -74),
  round: [[FENCE.x, FENCE.y, 4.6], [FENCE.x, FENCE.y - 18, M4], [FENCE.x, FENCE.y + 18, M4], ...[-1, 1].map((k): [number, number, number] => [FENCE_SWITCH[0], FENCE_SWITCH[1] + k * SWITCH.holes, M3])], slots: [],
}
const motorShelf: Plate = { label: 'Tablette du moteur, droite', part: 'module-butee', group: 'fixe', plane: 'xy', from: FENCE.motor, t: PLY, outline: box(262, -126, 311, -74), round: [[FENCE.x, FENCE.y, 11.3], ...square(FENCE.x, FENCE.y, 15.5, M3)], slots: [] }
/** Porte un rail de la hauteur. La vis, l'accouplement et le moteur passent entre les deux moitiés. */
const liftHalf: Plate = {
  label: 'Montant du rail, droite', part: 'module-hauteur', group: 'fixe', plane: 'xy', from: RAIL_FACE - T, t: PLY,
  outline: [[21.5, -312], [100, -312], [100, under], [75, under], [75, under + T], [35, under + T], [35, under], [26, under], [26, LIFT.bearing], [32, LIFT.bearing], [32, LIFT.bearing - T], [23, LIFT.bearing - T], [23, LIFT.motor + T], [32, LIFT.motor + T], [32, LIFT.motor], [21.5, LIFT.motor]],
  round: LIFT_HOLES.map((y) => [LIFT.rail.x, y, M3]),
  slots: [box(78, -110, 78 + T, -80), box(78, -220, 78 + T, -190)],
}
const fin: Plate = { label: 'Joue du module, droite', part: 'module-hauteur', group: 'fixe', plane: 'zy', from: 78, t: PLY, outline: comb(-145, -297, RAIL_FACE - T, under, { top: [[-135, -105, T]], right: [[-110, -80, T], [-220, -190, T]], left: [[-130, -90, T], [-250, -210, T]] }), round: [], slots: [] }

/** Collier : quatre couches collées, ouvertes devant et serrées par un boulon. */
const collar = (tenon: boolean): Point[] => {
  const [r, R, e] = [ROUTER.grip / 2, 48, CLAMP.half]
  const [a0, a1] = [Math.asin(-4 / R), Math.asin(Math.sqrt(R * R - e * e) / R)]
  const gap = Math.asin(1.5 / r)
  return [
    [-80, FRONT], ...(tenon ? ([[-30, FRONT], [-30, BLOCK_FACE], [30, BLOCK_FACE], [30, FRONT]] as Point[]) : []), [80, FRONT], [80, -12],
    ...arc(R, a0, a1, 14), [e, 64], [1.5, 64],
    ...arc(r, Math.PI / 2 - gap, Math.PI / 2 + gap - 2 * Math.PI, 72), [-1.5, 64], [-e, 64],
    ...arc(R, Math.PI - a1, Math.PI - a0, 14), [-80, -12],
  ]
}
const ribSlots = both([[64, 64 + T, 0]]).map(([a, b]) => box(a, -28, b, -15))
const carriage: Plate[] = [
  {
    label: 'Plaque du chariot', part: 'chariot', group: 'chariot', plane: 'xy', from: BLOCK_FACE, t: PLY, outline: box(-80, -224, 80, -82),
    round: [-50, 50].flatMap((x) => LIFT.blocks.flatMap((y) => square(x, y, BLOCK.holes, M3))),
    slots: [box(-18, NUT_FACE.lift - T, 18, NUT_FACE.lift), box(-30, COLLAR + T, 30, COLLAR + 2 * T), ...both([[64, 64 + T, 0]]).map(([a, b]) => box(a, -185, b, -155))],
  },
  { label: 'Porte-écrou', part: 'chariot', group: 'chariot', plane: 'xz', from: NUT_FACE.lift - T, t: PLY, outline: box(-18, -86, 18, FRONT), round: [[0, LIFT.z, NUT8.radius], [-NUT8.holes, LIFT.z, M3], [NUT8.holes, LIFT.z, M3]], slots: [] },
  ...[0, 1, 2, 3].map((n) => COLLAR + n * T).map((from, i): Plate => ({
    label: `Collier, couche ${4 - i}`, part: 'collier', group: 'chariot', plane: 'xz', from, t: PLY, outline: collar(i === 1),
    round: COLLAR_DOWELS.map(([x, z]) => [x, z, 4]), slots: i === 0 ? ribSlots : [],
  })),
]
const rib: Plate = {
  label: 'Équerre du collier, droite', part: 'collier', group: 'chariot', plane: 'zy', from: 64, t: PLY, round: [], slots: [],
  outline: [[FRONT, -210], [-36, -210], [-12, -130], [-12, COLLAR], [-15, COLLAR], [-15, COLLAR + T], [-28, COLLAR + T], [-28, COLLAR], [FRONT, COLLAR], [FRONT, -155], [BLOCK_FACE, -155], [BLOCK_FACE, -185], [FRONT, -185]],
}

const { half, height } = FENCE.opening
/** Fente d'une planche debout qui commence à `x`, à droite (1) ou en miroir (-1). */
const ear = (k: number, x: number, v0: number, v1: number) => box(Math.min(k * x, k * (x + T)), v0, Math.max(k * x, k * (x + T)), v1)
const fence: Plate[] = [
  {
    label: 'Face de la butée', part: 'butee', group: 'butee', plane: 'xy', from: -T, t: PLY,
    outline: comb(-301, 1, 301, 90, { left: [[25, 65, T]], right: [[25, 65, T]], bottom: [[-half, half, 1 - height], ...both([[130, 190, -T]])] }),
    round: [],
    slots: [-1, 1].flatMap((k) => [ear(k, 32, 30, 60), ear(k, 200, 40, 65), box(k * GUARD[0] - 2.6, 26, k * GUARD[0] + 2.6, 84)]),
  },
  {
    label: 'Semelle de la butée', part: 'butee', group: 'butee', plane: 'xz', from: 1, t: PLY,
    outline: comb(-301, -95, 301, -T, { left: [[-75, -35, T]], right: [[-75, -35, T]], top: [[-half, half, T - 45], ...both([[130, 190, T]])], bottom: [[-20, 20, -T]] }),
    round: [], slots: [-1, 1].flatMap((k) => [ear(k, 32, -75, -50), ear(k, 200, -70, -40)]),
  },
  { label: 'Fond du carter', part: 'aspiration', group: 'butee', plane: 'xy', from: -95, t: PLY, outline: comb(-32, SOLE, 32, 73, { bottom: [[-20, 20, T]] }), round: [[0, 43, 18]], slots: [] },
  { label: 'Dessus du carter', part: 'aspiration', group: 'butee', plane: 'xz', from: 73, t: PLY, outline: box(-32 - T, -95, 32 + T, -T), round: [], slots: [] },
  { label: 'Protecteur, montant', part: 'protecteur', group: 'butee', plane: 'xy', from: 0, t: PLY, outline: comb(-70, GUARD_LOW + T, 70, GUARD_LOW + 36, { bottom: both([[20, 45, T]]) }), round: [[-GUARD[0], GUARD[1], 2.6], [GUARD[0], GUARD[1], 2.6]], slots: [] },
  { label: 'Protecteur, tablette', part: 'protecteur', group: 'butee', plane: 'xz', from: GUARD_LOW, t: PLY, outline: comb(-70, 0, 70, 30, { bottom: both([[20, 45, -T]]) }), round: [], slots: [] },
]
const hood: Plate = { label: 'Côté du carter, droite', part: 'aspiration', group: 'butee', plane: 'zy', from: 32, t: PLY, outline: comb(-95, SOLE, -T, 73, { bottom: [[-75, -50, T]], right: [[30, 60, T]] }), round: [], slots: [] }
const brace: Plate = { label: 'Équerre de la butée, droite', part: 'butee', group: 'butee', plane: 'zy', from: 200, t: PLY, outline: [[-95, SOLE], [-70, SOLE], [-70, 1], [-40, 1], [-40, SOLE], [-T, SOLE], [-T, 40], [0, 40], [0, 65], [-T, 65], [-T, 85], [-24, 85], [-95, 25]], round: [], slots: [] }
const arm: Plate = {
  label: 'Bras droit', part: 'bras', group: 'butee', plane: 'zy', from: 301, t: PLY,
  outline: [[-120, -160], [0, -160], [0, 25], [-T, 25], [-T, 65], [0, 65], [0, 90], [-30, 90], [-100, 30], [-120, 0]],
  round: [[...LOCK, 3.2], ...FENCE.blocks.flatMap((z) => square(z, FENCE.rail.y, BLOCK.holes, M3))],
  slots: [box(NUT_FACE.fence - T, -118, NUT_FACE.fence, -82), box(-75, 1, -35, SOLE)],
}
/** Entre le côté et le bras ; 2 mm de feutrine côté caisson, et 1 mm de jeu. */
const pad: Plate = { label: 'Cale de blocage, droite', part: 'bras', group: 'butee', plane: 'zy', from: 301 - T, t: PLY, outline: box(-77, -160, -47, -130), round: [[...LOCK, 3.2]], slots: [] }
const nutTab: Plate = { label: 'Porte-écrou, droit', part: 'bras', group: 'butee', plane: 'xy', from: NUT_FACE.fence - T, t: PLY, outline: box(240, -118, 301 + T, -82), round: [[FENCE.x, FENCE.y, NUT8.radius], [FENCE.x, FENCE.y - NUT8.holes, M3], [FENCE.x, FENCE.y + NUT8.holes, M3]], slots: [] }

/** Râtelier des fraises, à droite : une tablette percée sur deux pieds, qui coiffent la traverse du bas. */
const shelf: Plate = {
  label: 'Râtelier, tablette droite', part: 'ratelier', group: 'fixe', plane: 'xz', from: RACK.top - T, t: PLY, outline: box(RACK.x[0], RACK.z[0], RACK.x[1], RACK.z[1]),
  round: CUTTERS.filter((c) => c.x > 0).map(({ x, z }) => [x, z, RACK.hole]), slots: RACK.legs.map((x) => box(x, lip, x + T, CASE.front)),
}
const legs = RACK.legs.map((from, i): Plate => ({
  label: `Râtelier, pied droit ${i + 1}`, part: 'ratelier', group: 'fixe', plane: 'zy', from, t: PLY, round: [], slots: [],
  outline: [[lip - 12, -340], [lip, -340], [lip, RACK.bottom], [CASE.front, RACK.bottom], [CASE.front, -340], [CASE.front + 12, -340], [CASE.front + 12, RACK.top - T], [CASE.front, RACK.top - T], [CASE.front, RACK.top], [lip, RACK.top], [lip, RACK.top - T], [lip - 12, RACK.top - T]],
}))

/** Pièces qui vont par deux, de chaque côté. */
const pairs: [Plate, string][] = [[side, 'Côté gauche'], [liftHalf, 'Montant du rail, gauche'], [fin, 'Joue du module, gauche'], [bearingShelf, 'Tablette du palier, gauche'], [motorShelf, 'Tablette du moteur, gauche'], [boxSide, 'Boîte, côté gauche'], [rib, 'Équerre du collier, gauche'], [hood, 'Côté du carter, gauche'], [brace, 'Équerre de la butée, gauche'], [arm, 'Bras gauche'], [pad, 'Cale de blocage, gauche'], [nutTab, 'Porte-écrou, gauche'], [shelf, 'Râtelier, tablette gauche'], ...legs.map((p, i): [Plate, string] => [p, `Râtelier, pied gauche ${i + 1}`])]
export const PLATES: Plate[] = [...fixed, ...carriage, ...fence, ...pairs.flatMap(([p, left]) => {
  const other = flip(p, left)
  // le support du contact de la hauteur entre dans le montant de gauche
  if (p === liftHalf) other.slots.push(box(-88, LIFT.home - 224 - SWITCH.high - T, -66, LIFT.home - 224 - SWITCH.high))
  return [p, other]
})]

const inside = (line: Point[], u: number, v: number) => {
  let hit = false
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [[au, av], [bu, bv]] = [line[i], line[j]]
    if (av > v !== bv > v && u < ((bu - au) * (v - av)) / (bv - av) + au) hit = !hit
  }
  return hit
}
/** Du bois à cet endroit du plan de la planche ? */
export const solidAt = (p: Plate, u: number, v: number): boolean => inside(p.outline, u, v) && !p.round.some(([a, b, r]) => Math.hypot(u - a, v - b) < r) && !p.slots.some((s) => inside(s, u, v))
/** Coordonnées (u, v, troisième axe) d'un point de la table, pour une planche. */
export const toPlate = (plane: Plane, x: number, y: number, z: number): [number, number, number] => (plane === 'xy' ? [x, y, z] : plane === 'zy' ? [z, y, x] : [x, z, y])
/** Surface (mm²), trous enlevés. */
export const area = (p: Plate): number => {
  const poly = (line: Point[]) => Math.abs(line.reduce((n, [u, v], i) => n + u * line[(i + 1) % line.length][1] - line[(i + 1) % line.length][0] * v, 0)) / 2
  return poly(p.outline) - p.round.reduce((n, [, , r]) => n + Math.PI * r * r, 0) - p.slots.reduce((n, s) => n + poly(s), 0)
}
/** Masse de bois (kg) d'un ensemble : contreplaqué de bouleau, 680 kg/m³. */
export const mass = (group: Moving): number => PLATES.filter((p) => p.group === group).reduce((n, p) => n + area(p) * p.t * 680e-9, 0)
