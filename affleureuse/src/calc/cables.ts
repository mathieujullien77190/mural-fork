import { SOCKETS } from '#lib/hardware'
import type { Vec } from './bolts.ts'
import { BOARD_AT, FENCE, LIFT, ROUTER, STICK, SWITCH, TABLE } from './layout.ts'
import { CORD, FENCE_SWITCH, LIFT_SWITCH } from './plates.ts'

/** Un bout de câble : sa fiche, et ses fils nus de chaque broche jusqu'au départ de la gaine (`grip`). */
export interface End {
  matters: readonly string[]
  pins: Vec[]
  /** Par où les fils quittent la fiche. */
  out: Vec
  grip: Vec
  plug: { at: Vec; size: Vec }
}
export interface Cable {
  /** Même nom que dans `docs/cablage.md`. */
  from: string
  /** Prise de la carte. */
  socket: string
  r: number
  way: Vec[]
  ends: End[]
}

/** Bobines 2B, 2A, 1A, 1B, dans l'ordre des broches de la carte ; couleurs de la V1. */
const COILS = ['plastique-noir', 'fil-vert', 'fil-rouge', 'fil-bleu'] as const
/** Signal, puis masse. */
const PAIR = ['fil-bleu', 'plastique-noir'] as const
const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]

// ---- côté carte : vue de derrière, donc x retourné ; fiches enfoncées vers l'avant ----
const [PIN_Z, PLUG_Z, GRIP_Z] = [BOARD_AT.z - 11.2, BOARD_AT.z - 7.25, BOARD_AT.z - 26]
/** Profondeur des câbles à travers la fente de la boîte, et contre le dos. */
const [SLOT, BACK] = [-372, -350]
const OUT: Vec = [0, 0, -1]
const boardMotor = (socket: 'X' | 'Y1' | 'Z'): End => {
  const { y, step, [socket]: x0 } = SOCKETS.motors
  const [x, up] = [-(x0 + 1.5 * step), BOARD_AT.y - y]
  return { matters: COILS, pins: [0, 1, 2, 3].map((i): Vec => [-(x0 + i * step), up, PIN_Z]), out: OUT, grip: [x, up, GRIP_Z], plug: { at: [x, up, PLUG_Z], size: [10, 4, 8.5] } }
}
const boardPair = (x0: number, signal: number, ground: number): End => {
  const [s, g] = [BOARD_AT.y - signal, BOARD_AT.y - ground]
  return { matters: PAIR, pins: [[-x0, s, PIN_Z], [-x0, g, PIN_Z]], out: OUT, grip: [-x0, g, GRIP_Z], plug: { at: [-x0, g, PLUG_Z], size: [4, 7.4, 8.5] } }
}
const boardContact = (socket: 'X' | 'Y' | 'Z') => boardPair(SOCKETS.contacts[socket], SOCKETS.contacts.signal, SOCKETS.contacts.ground)
/** De la hauteur `y`, sous la boîte, à la fiche : par la fente, puis devant les composants. */
const rise = ({ grip: [x, y, z] }: End, from: number, depth = BACK): Vec[] => [...(depth === SLOT ? [] : [[x, from, depth] as Vec]), [x, from, SLOT], [x, -240, SLOT], [x, -228, z], [x, y, z]]

// ---- côté machine ----
/** Prise du moteur, relevée sur sa CAO : sous la face, devant l'axe ; quatre broches servent, sur six. */
const MOTOR_PLUG = { down: 18.3, face: 25.65, pins: [-5.3, -1, 1.1, 5.3] } as const
/** `face` : milieu de la prise ; `across` : le long des broches. */
const motorEnd = (face: Vec, out: Vec, across: Vec, size: Vec): End => ({
  matters: COILS, pins: MOTOR_PLUG.pins.map((k) => add(add(face, out, 3.4), across, k)), out, grip: add(face, out, 15), plug: { at: add(face, out, 1), size },
})
const contactEnd = (face: Vec, out: Vec, across: Vec, size: Vec): End => ({
  matters: PAIR, pins: [-2.5, 2.5].map((k) => add(add(face, out, 2.8), across, k)), out, grip: add(face, out, 10), plug: { at: add(face, out, 1), size },
})
/** Du milieu du contact au bord de sa prise, et hauteur de la prise sur le circuit. */
const CONTACT_PLUG = { edge: 14.5, high: 4.5 } as const

const liftMotor = (): Cable => {
  const [a, b] = [motorEnd([0, LIFT.motor - MOTOR_PLUG.down, LIFT.z - MOTOR_PLUG.face], [0, 0, -1], [1, 0, 0], [13.6, 4, 5]), boardMotor('Z')]
  const y = a.grip[1]
  return { from: 'Moteur de la hauteur', socket: 'Z-Motor', r: 2.5, ends: [a, b], way: [a.grip, [0, y, -130], [6, y, -170], [6, y, SLOT], [6, -290, SLOT], ...rise(b, -290, SLOT)] }
}
const liftContact = (): Cable => {
  const base = LIFT.home - 224 - SWITCH.high
  const [a, b] = [contactEnd([LIFT_SWITCH[0] - CONTACT_PLUG.edge, base + CONTACT_PLUG.high, LIFT_SWITCH[1]], [-1, 0, 0], [0, 0, 1], [5, 4.6, 8.4]), boardContact('Z')]
  const [, y, z] = a.grip
  return { from: 'Contact de la hauteur', socket: 'fin de course Z', r: 1.4, ends: [a, b], way: [a.grip, [-112, y, z], [-112, -304, z], [-112, -304, -180], [-6, -304, -300], [-6, -304, SLOT], ...rise(b, -304, SLOT)] }
}
const fenceMotor = (k: 1 | -1): Cable => {
  const [a, b] = [motorEnd([k * (FENCE.x - MOTOR_PLUG.face), FENCE.y, FENCE.motor - MOTOR_PLUG.down], [-k, 0, 0], [0, k, 0], [5, 13.6, 4]), boardMotor(k > 0 ? 'X' : 'Y1')]
  return { from: `Moteur de la butée, ${k > 0 ? 'droite' : 'gauche'}`, socket: k > 0 ? 'X-Motor' : 'Y1', r: 2.5, ends: [a, b], way: [a.grip, [k * 236, FENCE.y, a.grip[2]], [k * 236, FENCE.y, BACK], [k * 236, -274, BACK], ...rise(b, -274)] }
}
const fenceContact = (k: 1 | -1): Cable => {
  const [a, b] = [contactEnd([k * (FENCE_SWITCH[0] - CONTACT_PLUG.edge), FENCE_SWITCH[1], FENCE.bearing + CONTACT_PLUG.high], [-k, 0, 0], [0, 1, 0], [5, 8.4, 4.6]), boardContact(k > 0 ? 'X' : 'Y')]
  const y = k > 0 ? -258 : -266
  return { from: `Contact de la butée, ${k > 0 ? 'droite' : 'gauche'}`, socket: `fin de course ${k > 0 ? 'X' : 'Y'}`, r: 1.4, ends: [a, b], way: [a.grip, [k * 221, a.grip[1], a.grip[2]], [k * 221, a.grip[1], BACK], [k * 221, y, BACK], ...rise(b, y)] }
}
/** Rouleau du câble de la plaque de zéro, rangé derrière la table. */
export const COIL = { at: [-150, -190, BACK] as Vec, radius: 26 }
const probe = (): Cable => {
  const b = boardPair(SOCKETS.probe.x, SOCKETS.probe.signal, SOCKETS.probe.ground)
  const x = COIL.at[0] + COIL.radius
  return { from: 'Plaque et pince de zéro', socket: 'Probe', r: 1.4, ends: [b], way: [[x, COIL.at[1], BACK], [x, -215, BACK - 2], [x, -290, -362], [b.grip[0], -290, -362], ...rise(b, -278, SLOT)] }
}
/** Fiche ronde de l'alimentation : axe, et bout d'où sort le câble. */
export const JACK = { x: -SOCKETS.power[0], z: BOARD_AT.z - 6.7, top: BOARD_AT.y - SOCKETS.power[1], length: 30, radius: 4.2 } as const
const power = (): Cable => ({
  from: 'Câble 20 V', socket: 'POWER', r: 2.2, ends: [],
  way: [[JACK.x, JACK.top - JACK.length, JACK.z], [JACK.x, TABLE.floor + 3, JACK.z], [JACK.x, TABLE.floor + 3, -470]],
})
/** Câble 230 V de l'affleureuse, à la hauteur `h` : à droite du module, posé sur l'établi, puis dehors par le dos. Loin de ceux de la carte. */
export const routerCord = (h: number): Vec[] => {
  const end = h - STICK - ROUTER.collet - ROUTER.length
  const low = TABLE.floor + CORD.radius + 1
  return [[0, end, 0], [0, end - 28, 0], [60, end - 42, 20], [CORD.x, low + 25, 10], [CORD.x, low, -60], [CORD.x, low, TABLE.back - 90]]
}
/** Câbles, de la machine à la carte. Aucun ne bouge. */
export const CABLES: Cable[] = [liftMotor(), fenceMotor(1), fenceMotor(-1), liftContact(), fenceContact(1), fenceContact(-1), probe(), power()]
