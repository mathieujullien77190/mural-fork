/**
 * Fils du robot, dans son repère (mm : x droite, y hauteur depuis le mur, z bas).
 * Prises et broches : plan officiel « MKS DLC32 V2.1 PIN » (Makerbase), places relevées sur la CAO de la carte. Trajets dessinés pour la vue 3D.
 */
type Pin = [x: number, z: number]
const row = (names: string[], x: number, z: number, dx: number, dz: number): Record<string, Pin> => Object.fromEntries(names.map((n, i) => [n, [x + i * dx, z + i * dz]]))
const COILS = ['2B', '2A', '1A', '1B']
export const BOARD = {
  'X-Motor': row(COILS, -34.25, 0.1, 2.5, 0),
  'Z-Motor': row(COILS, 6.4, 0.1, 2.5, 0),
  I2C: row(['3V3', 'G', 'SDA', 'SCL'], 16.8, 5.65, 0, 2.54),
  Probe: row(['5V', 'G', 'S'], 22.7, 6.9, 0, 2.5),
  /** `V` : 12/24 V, ne jamais y brancher le servo. */
  TTL: row(['S', 'G', 'V'], 28.65, 1.2, 2.5, 0),
} satisfies Record<string, Record<string, Pin>>
export type Socket = keyof typeof BOARD
/** Prise ronde POWER de la carte. */
export const POWER = [-25.3, 12.7, 68] as const
/** Crochet du capot où se coince le câble : juste après un virage doux à la sortie de la fiche (`CABLE` dans `scripts/wood.mjs`). */
export const HOOK_X = 8

/** Point du trajet ; `w` : 0 suit la pièce de départ quand la vue s'écarte, 1 suit celle d'arrivée. */
export type Way = [x: number, y: number, z: number, w: number]
export interface Wire {
  /** Nom du côté du départ, comme dans `docs/cablage.md`. */
  from: string
  socket: Socket | 'POWER'
  pin: string
  matter: string
  radius: number
  /** Éléments de la vue 3D reliés. */
  parts: [string, string]
  path: Way[]
}

/** Dessus d'une fiche Dupont enfoncée sur la carte. */
export const DUPONT_TOP = 22.5
/** Dessus de la fiche d'un moteur, côté carte. */
export const PLUG_TOP = 17.5

const motor = (side: -1 | 1, socket: 'X-Motor' | 'Z-Motor'): Wire[] => {
  const cx = side * 44.75
  return ['plastique-noir', 'fil-vert', 'fil-rouge', 'fil-bleu'].map((matter, i): Wire => {
    const [x, z] = (BOARD[socket] as Record<string, Pin>)[COILS[i]]
    const slot = side * 44.75 + (i - 1.5) * 1.35
    // le fil qui va le plus loin passe le plus près des moteurs : pas de croisement
    const lane = -8.4 + 1.35 * (side < 0 ? 3 - i : i)
    const far = side > 0
    return {
      from: side < 0 ? 'Moteur gauche' : 'Moteur droit', socket, pin: COILS[i], matter, radius: 0.55, parts: ['motors', 'board'],
      path: [
        [cx + [-5.3, -1, 1.1, 5.3][i], 71.35, -13.2, 0],
        [cx + (i - 1.5) * 2.4, 67, -10.5, 0],
        [slot, 50, -13.5, 0.2],
        [slot, 40, -15.4, 0.5],
        [slot, 36.5, -15.75, 0.5], // encoche du bord du capot
        [slot, 32.5, -15.75, 0.5],
        [slot, 29, -15.2, 0.6],
        ...(far ? ([[34, 27.8, lane, 0.8], [25, 26.6, lane, 0.9], [x + 3.5, 23.8, lane, 1]] satisfies Way[]) : ([[(slot + x) / 2, 25, lane, 0.8]] satisfies Way[])),
        [x, 20, -2.6, 1],
        [x, PLUG_TOP - 0.3, z, 1],
      ],
    }
  })
}

const screen = (from: string, pin: string, i: number, matter: string): Wire => {
  const [x, z] = (BOARD.I2C as Record<string, Pin>)[pin]
  const zs = 5.6 + 2.54 * i
  const lane = -1.7 + 1.35 * i
  return {
    from, socket: 'I2C', pin, matter, radius: 0.6, parts: ['screen', 'board'],
    path: [[-16.35, 19.6, zs, 0], [-15.6, 17.4, zs - 0.2, 0], [-12.4, 17.6, 2.6 + 1.9 * i, 0.3], [-7, 21, lane, 0.5], [8.5, 22.4, lane, 1], [13, 24.4, 0.4 + 1.1 * i, 1], [x, 24.4, z, 1], [x, DUPONT_TOP - 0.3, z, 1]],
  }
}

const servo = (from: string, socket: 'TTL' | 'Probe', pin: string, matter: string, y: number, way: Way[]): Wire => {
  const [x, z] = (BOARD[socket] as Record<string, Pin>)[pin]
  return { from, socket, pin, matter, radius: 0.6, parts: ['servo', 'board'], path: [[37.7, y, -12.55, 0], [39.3, y, -12.3, 0], ...way, [x, DUPONT_TOP - 0.3, z, 1]] }
}

/** Câble d'alimentation : par-dessus le crochet, en arc de 8 mm de rayon, puis de l'autre côté vers le mur. */
const OVER = Array.from({ length: 13 }, (_, i): Way => {
  const a = (Math.min(135, 180 - 15 * i) * Math.PI) / 180
  const straight = 1.5 * Math.max(0, 3 - i)
  return [HOOK_X, 35 + 8 * Math.sin(a) - straight, 81.7 - 8 * Math.cos(a) + straight, 0]
})
/** Du crochet à la fiche : un quart de cercle de 11 mm de rayon. */
const TURN = Array.from({ length: 9 }, (_, i): Way => {
  const a = (i * Math.PI) / 16
  return [HOOK_X - 11 + 11 * Math.cos(a), POWER[1] + 11 - 11 * Math.sin(a), 73.7 + 3.1 * (1 - Math.cos((i * Math.PI) / 8)) / 2, Math.min(1, i / 5)]
})

export const WIRES: Wire[] = [
  ...motor(-1, 'X-Motor'),
  ...motor(1, 'Z-Motor'),
  screen('Écran `VCC`', '3V3', 0, 'fil-rouge'),
  screen('Écran `GND`', 'G', 1, 'plastique-noir'),
  screen('Écran `SDA`', 'SDA', 2, 'fil-jaune'),
  screen('Écran `SCL`', 'SCL', 3, 'fil-bleu'),
  servo('Servo, fil orange', 'TTL', 'S', 'fil-orange', 16.65, [[40.6, 18.5, -9, 0.4], [36, 21.5, -5, 1], [30.5, 24.6, -0.4, 1]]),
  servo('Servo, fil rouge', 'Probe', '5V', 'fil-rouge', 15.5, [[42, 17.5, -8, 0.4], [38.5, 22, -2.5, 1], [30, 25.6, 4.4, 1], [24, 25, 6.5, 1]]),
  servo('Servo, fil brun', 'Probe', 'G', 'fil-brun', 14.35, [[43.4, 16.5, -7, 0.4], [40.5, 21.5, -0.5, 1], [31, 25.6, 6.6, 1], [24, 25, 9, 1]]),
  // de la carte au crochet du capot, tout droit : un seul virage, puis il traverse le crochet de bas en haut
  { from: 'Câble USB-C → rond 5,5 × 2,1 mm', socket: 'POWER', pin: '', matter: 'plastique-noir', radius: 1.7, parts: ['w-cover', 'board'], path: [...OVER, [HOOK_X, 32.9, 73.7, 0], [HOOK_X, 30.8, 73.7, 0], [HOOK_X, 28, 73.7, 0], [HOOK_X, 25.7, 73.7, 0], ...TURN, [POWER[0] + 19, POWER[1], POWER[2] + 8.8, 1]] },
]
/** Bout dessiné du câble, d'où la simulation le prolonge jusqu'au mur. */
export const CABLE_END = [OVER[0][0], OVER[0][1], OVER[0][2]] as const

type Point = [number, number, number]
/** Bout droit du câble et des courroies avant leur rouleau, pour dégager le robot. */
export const STRAIGHT = 300
export const polyline = (pts: readonly (readonly number[])[]): number => pts.slice(1).reduce((s, p, i) => s + Math.hypot(...[0, 1, 2].map((k) => p[k] - pts[i][k])), 0)
/** Longueur du câble d'alimentation acheté, de la fiche ronde à la fiche USB-C (`docs/achats.md`). */
export const CABLE_LENGTH = 2000
/** Reste du câble, devant les prises : un long bout droit, des tours empilés vers le mur, puis un bout droit jusqu'à la fiche USB-C. */
const slack = (radius: number): Point[] => {
  const [cx, cz] = [HOOK_X - radius, CABLE_END[2] + STRAIGHT]
  const turns = 6.25
  const steps = turns * 24
  const lead: Point[] = [2, 1, 0].map((i): Point => [OVER[i][0], OVER[i][1], OVER[i][2]])
  const from = lead[2]
  for (let z = from[2] + 6; z < cz - 4; z += 6) lead.push([HOOK_X, 31 + (from[1] - 31) * Math.exp((from[2] - z) / 5), z])
  const coil = Array.from({ length: steps + 1 }, (_, i): Point => {
    const a = (i * Math.PI) / 12
    return [cx + radius * Math.cos(a), 31 - (3.7 * i) / 24, cz + radius * Math.sin(a)]
  })
  const [x, y, z] = coil[steps]
  return [...lead, ...coil, ...[5, 10, 15].map((d): Point => [x - d, y, z])]
}
/** Le rayon de l'enroulement est celui qui donne la longueur entière. */
export const CABLE_SLACK = (() => {
  const fixed = polyline(WIRES.find((w) => w.socket === 'POWER')!.path) - polyline(OVER.slice(0, 3))
  let radius = 45
  for (let i = 0; i < 20; i++) radius += (CABLE_LENGTH - fixed - polyline(slack(radius))) / 45
  return slack(radius)
})()
