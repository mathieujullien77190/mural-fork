import { bundle, COILS, CONTACT, contactEnd, MOTOR_PLUG, motorEnd, PAIR, rounded, SOCKETS, type Bundle, type End } from '#lib/hardware'
import type { Vec } from './bolts.ts'
import { BOARD_AT, FENCE, LIFT, PHONE, ROUTER, STICK, SWITCH, TABLE } from './layout.ts'
import { CHARGER, CUBE, PLUG, portOf } from './mains.ts'
import { CORD, FENCE_SWITCH, LIFT_SWITCH, LIFT_WIRES, PHONE_AT, PHONE_HOLE, ZERO } from './plates.ts'

export interface Cable {
  /** Même nom que dans `docs/cablage.md`. */
  from: string
  /** Prise de la carte. */
  socket: string
  r: number
  way: Vec[]
  ends: End[]
  /** Fils sans gaine, d'une fiche à l'autre ; absent : un câble gainé, qui suit `way`. */
  wires?: Bundle
}
/** Rayon des virages, quand il y a la place. */
export const BEND = 20
type Plain = Omit<Cable, 'wires'>

// ---- côté carte : vue de derrière, donc x retourné ; fiches enfoncées vers l'avant ----
const [PIN_Z, PLUG_Z, GRIP_Z] = [BOARD_AT.z - 11.2, BOARD_AT.z - 7.25, BOARD_AT.z - 26]
/** Profondeur des câbles à travers la fente de la niche, et sous elle, derrière le module. */
const [SLOT, BACK] = [-262, -240]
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
/** Câbles vendus avec les contacts : blanc, noir, et un rouge qui ne sert pas. */
const leads = (e: End): End => ({ ...e, matters: ['plastique-blanc', 'plastique-noir'] })
const boardContact = (socket: 'X' | 'Y' | 'Z') => leads(boardPair(SOCKETS.contacts[socket], SOCKETS.contacts.signal, SOCKETS.contacts.ground))
/** De la hauteur `y`, sous la niche, à la fiche : par la fente, puis devant les composants. `side` : le côté d'où il vient ; `reach` : de combien il quitte sa ligne avant sa colonne. */
const rise = ({ grip: [x, y, z] }: End, from: number, side: 1 | -1, depth = BACK, reach = 26): Vec[] => [...(depth === SLOT ? [[x, from, SLOT] as Vec] : [[x + side * reach, from, depth], [x, from + 14, SLOT]] as Vec[]), [x, -240, SLOT], [x, -228, z], [x, y, z]]

// ---- côté machine ----
const liftMotor = (): Plain => {
  const [a, b] = [motorEnd([0, LIFT.motor - MOTOR_PLUG.down, LIFT.z - MOTOR_PLUG.face], [0, 0, -1], [1, 0, 0], [13.6, 4, 5]), boardMotor('Z')]
  const y = a.grip[1]
  return { from: 'Moteur de la hauteur', socket: 'Z-Motor', r: 2.5, ends: [a, b], way: [[LIFT_WIRES.motor, y, -165], ...rise(b, y, 1, SLOT)] }
}
const liftContact = (): Plain => {
  const base = LIFT.home + LIFT.foot - SWITCH.high
  const [a, b] = [leads(contactEnd([LIFT_SWITCH[0] - CONTACT.edge, base + CONTACT.plug, LIFT_SWITCH[1]], [-1, 0, 0], [0, 0, 1], [5, 4.6, 8.4])), boardContact('Z')]
  const [, y, z] = a.grip
  return { from: 'Contact de la hauteur', socket: 'fin de course Z', r: 1.4, ends: [a, b], way: [[-112, y, z], [-112, -304, z], [-112, -304, -115], [LIFT_WIRES.contact, LIFT_WIRES.y, -135], [LIFT_WIRES.contact, LIFT_WIRES.y, -168], [b.grip[0], -304, -225], ...rise(b, -304, 1, SLOT)] }
}
const fenceMotor = (k: 1 | -1): Plain => {
  const [a, b] = [motorEnd([k * (FENCE.x - MOTOR_PLUG.face), FENCE.y, FENCE.motor - MOTOR_PLUG.down], [-k, 0, 0], [0, k, 0], [5, 13.6, 4]), boardMotor(k > 0 ? 'X' : 'Y1')]
  return { from: `Moteur de la butée, ${k > 0 ? 'droite' : 'gauche'}`, socket: k > 0 ? 'X-Motor' : 'Y1', r: 2.5, ends: [a, b], way: [[k * 236, FENCE.y, a.grip[2]], [k * 236, FENCE.y, BACK], [k * 236, -284, BACK], ...rise(b, -284, k)] }
}
const fenceContact = (k: 1 | -1): Plain => {
  const [a, b] = [leads(contactEnd([k * (FENCE_SWITCH[0] - CONTACT.edge), FENCE_SWITCH[1], FENCE.bearing + CONTACT.plug], [-k, 0, 0], [0, 1, 0], [5, 8.4, 4.6])), boardContact(k > 0 ? 'X' : 'Y')]
  const y = k > 0 ? -270 : -276
  return { from: `Contact de la butée, ${k > 0 ? 'droite' : 'gauche'}`, socket: `fin de course ${k > 0 ? 'X' : 'Y'}`, r: 1.4, ends: [a, b], way: [[k * 224.5, a.grip[1], a.grip[2]], [k * 224.5, a.grip[1] - 20, BACK], [k * 224.5, y, BACK], ...rise(b, y, k, BACK, k > 0 ? 7 : 26)] }
}
/** Derrière le bandeau, à gauche : les deux fils du zéro se séparent ici, le noir vers le bord. `zero.ts` les continue. */
export const SPLIT: Vec = [-241, -74, ZERO.z - 32]
export const PROBE_END: End = {
  matters: PAIR, pins: [1, -1].map((k): Vec => [SPLIT[0] + k * 0.9, SPLIT[1], SPLIT[2]]), out: OUT,
  grip: [SPLIT[0], SPLIT[1], SPLIT[2] - 15], plug: { at: [0, 0, 0], size: [0, 0, 0] },
}
const probe = (): Plain => {
  const b = boardPair(SOCKETS.probe.x, SOCKETS.probe.signal, SOCKETS.probe.ground)
  const [x, y, z] = SPLIT
  return { from: 'Plaque et pince de zéro', socket: 'Probe', r: 1.4, ends: [b], way: [[x, y, z - 19], [-256, -200, 80], [-256, -200, -200], [-256, -296, -215], [-240, -296, BACK], ...rise(b, -296, -1)] }
}
/** Fiche ronde coudée de l'alimentation, d'après l'annonce : axe ; `y` : hauteur de son câble, qui part vers l'arrière ; `down` : corps ; `length` : de l'axe au bout du manchon. */
export const JACK = { x: -SOCKETS.power[0], z: BOARD_AT.z - 6.7, top: BOARD_AT.y - SOCKETS.power[1], y: BOARD_AT.y - SOCKETS.power[1] - 11, down: 11, length: 13, radius: 4.5 } as const
const power = (): Plain => ({
  from: 'Câble 20 V', socket: 'POWER', r: 1.8, ends: [],
  way: [[JACK.x, JACK.y, JACK.z - JACK.length], [JACK.x, JACK.y, SLOT - 13], [JACK.x, -240, SLOT], [JACK.x, -300, SLOT], [44, -300, -264], [100, -300, -264], [100, -84, SLOT], [100, -84, portOf(CHARGER)[2]], portOf(CHARGER)],
})
/** Câble 230 V de l'affleureuse, à la hauteur `h` : à droite du module, sans toucher l'établi, dans son crochet, puis dans la niche par-dessous, jusqu'à la prise du bas. */
export const routerCord = (h: number): Vec[] => {
  const end = h - STICK - ROUTER.collet - ROUTER.length
  // posé dans son crochet, sous la niche
  const low = -304 + CORD.radius
  const back = -ROUTER.cordBack
  return [[0, end, back], [0, end - 28, back], [60, end - 42, 20], [CORD.x - 4, low, -80], [CORD.x, low, -205], [CORD.x, low, -240], [120, -250, -300], [140, -205, -325], [PLUG.x, PLUG.y - 12, -325], [PLUG.x, PLUG.y, PLUG.end]]
}
/** Prise du plateau : ses hauteurs (dessous du corps, haut de la fiche branchée dessus). */
export const SOCKET = { bottom: -31, plug: 25 } as const
/** Du chargeur du téléphone à la prise du plateau, tout droit, dans la niche. Ne bouge pas. */
export const phoneFeed = (): Vec[] => {
  const { x, z } = PHONE_HOLE
  const [from, back] = [portOf(CUBE), portOf(CUBE)[2]]
  return [from, [105, CUBE.y, back], [105, CUBE.y, z], [x, CUBE.y + 14, z], [x, SOCKET.bottom, z]]
}
/** Câble court, butée à `d` : de la prise du plateau au téléphone. Il se pose sur le plateau quand la butée s'éloigne. */
export const phoneCord = (d: number): Vec[] => {
  const { x, z } = PHONE_HOLE
  const port = PHONE_AT.z - d
  const up = PHONE_AT.y + PHONE.thick / 2
  const top = SOCKET.plug + 21
  const low = top - 36 * Math.min(1, (-134 - d - z) / 100)
  return [[x, SOCKET.plug, z], [x, top, z], [x + 14, top, z + 16], [136, low, -118 - d], [130, up, port - 12], [115, up, port], [PHONE.length / 2, up, port]]
}
/** Câbles, de la machine à la carte. Aucun ne bouge. */
export const CABLES: Cable[] = [liftMotor(), fenceMotor(1), fenceMotor(-1), liftContact(), fenceContact(1), fenceContact(-1), probe(), power()].map((c) => {
  const [a, b] = c.ends.length === 1 ? [PROBE_END, c.ends[0]] : c.ends
  return a ? { ...c, wires: bundle(a, b, c.way, c.r, BEND) } : c
})
/** Milieu d'un câble, virages compris. */
export const centreOf = (c: Cable): Vec[] => c.wires?.centre ?? rounded(c.way, BEND)
