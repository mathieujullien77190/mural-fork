import { COILS, CONTACT, contactEnd, PAIR, SOCKETS, type End } from '#lib/hardware'
import { CASE, CHAIN, CHAIN_X, CHAIN_Z, DRIVE, HEAD_DRIVE, MOTOR, PLATE, PLATE_BOTTOM, PRESSED, TRAVEL, WALL, type Vec } from './layout.ts'

/** Un câble en morceaux : `fixe`, puis dans une chaîne, puis `poutre` (depuis le milieu de la poutre), chaîne, puis `tete`. */
export interface Cable {
  /** Même nom que dans `docs/cablage.md`. */
  from: string
  to: string
  r: number
  matter: string
  runs: { group: 'fixe' | 'poutre' | 'tete' | 'plaque'; way: Vec[] }[]
  ends: { group: 'fixe' | 'poutre' | 'tete'; end: End }[]
}

/** Carte debout contre le dos de sa boîte, composants vers soi. */
export const BOARD_AT: Vec = [690, -505, CASE.z[0] + CASE.wall + 16]
const [bx, by, bz] = BOARD_AT
const OUT: Vec = [0, 0, 1]
const boardMotor = (socket: 'X' | 'Y1' | 'Z'): End => {
  const { y, step, [socket]: x0 } = SOCKETS.motors
  const [x, up] = [bx + x0 + 1.5 * step, by - y]
  return { matters: COILS, pins: [0, 1, 2, 3].map((i): Vec => [bx + x0 + i * step, up, bz + 11.2]), out: OUT, grip: [x, up, bz + 26], plug: { at: [x, up, bz + 7.25], size: [10, 4, 8.5] } }
}
const boardPair = (x0: number, signal: number, ground: number, matters: readonly string[] = PAIR): End => {
  const [s, g] = [by - signal, by - ground]
  return { matters, pins: [[bx + x0, s, bz + 11.2], [bx + x0, g, bz + 11.2]], out: OUT, grip: [bx + x0, g, bz + 26], plug: { at: [bx + x0, g, bz + 7.25], size: [4, 7.4, 8.5] } }
}
const boardContact = (s: 'X' | 'Y' | 'Z') => boardPair(SOCKETS.contacts[s], SOCKETS.contacts.signal, SOCKETS.contacts.ground)
/** Prise TTL : signal, puis masse à côté. La broche V sort du 12/24 V : jamais elle. */
const boardLaser = (): End => {
  const [x, y] = [bx + SOCKETS.servo[0][0], by - SOCKETS.servo[0][1]]
  return { matters: ['fil-jaune', 'plastique-noir'], pins: [[x, y, bz + 11.2], [x + 2.5, y, bz + 11.2]], out: OUT, grip: [x + 1.2, y, bz + 26], plug: { at: [x + 1.2, y, bz + 7.25], size: [7.4, 4, 8.5] } }
}

/** Bornes des relais et des boutons, dans la boîte. */
export const RELAYS = { x: [800, 836], y: -470, z: CASE.z[0] + CASE.wall } as const
export const TERMINALS = { x: 885, y: -470, z: CASE.z[0] + CASE.wall } as const
/** Trous où tous les câbles traversent le bac, au fond à droite : place, écart. */
const THROUGH = { x: 876, step: 10, z: -508 } as const
const LANES = 8
/** Du haut de la boîte au bout fixe de la grande chaîne. `lane` : 0 à 7. `start` : arrive au niveau `level` de la voie. */
const level = (lane: number) => -375 + (LANES - 1 - lane) * 9
const chainZ = (lane: number) => -556 + lane * 7.6
const climb = (lane: number): Vec[] => {
  const [x, z] = [THROUGH.x + lane * THROUGH.step, chainZ(lane)]
  return [[x, -110, THROUGH.z], [x, -110, -570], [x, 213, -570], [x, 213, z], [-146, 213, z], [-146, CHAIN_X.shelf + CHAIN.height / 2, z], [CHAIN_X.fixed, CHAIN_X.shelf + CHAIN.height / 2, z]]
}
const fromBoard = (end: End, lane: number): Vec[] => {
  const [x, y, z] = end.grip
  const [to, high] = [THROUGH.x + lane * THROUGH.step, level(lane)]
  return [[x, y, z], [x, y, z + 14], [x, high, z + 14], [to, high, z + 14], [to, high, THROUGH.z], ...climb(lane)]
}

// ---- sur la poutre ----
/** Bouts mobiles des chaînes. */
const TOP_X = CHAIN_X.shelf + CHAIN.height / 2 + 2 * CHAIN.radius
const LOW_Z = CHAIN_Z.shelf + CHAIN.height / 2
const TOP_Z = LOW_Z + 2 * CHAIN.radius
/** Sort de la grande chaîne, chaque voie un peu plus loin que la suivante : elles ne se croisent pas en tournant vers la poutre. */
const leave = (lane: number) => -72 - (LANES - 1 - lane) * 6.5
const lowerZ = (lane: number) => -470 + lane * 7.6 + (lane > 2 ? 20 : 0)
const down = (lane: number, z = lowerZ(lane)): Vec[] => [[CHAIN_X.end, TOP_X, chainZ(lane)], [leave(lane), TOP_X, chainZ(lane)], [leave(lane), TOP_X, z]]
/** Voies le long de la poutre, sous la tablette de la petite chaîne : [x, y]. */
const ALONG: Record<number, [number, number]> = { 0: [-29, 84], 3: [-38, 76], 4: [-29, 68], 5: [-38, 84], 7: [-38, 60] }
const beamRun = (lane: number, to: number): Vec[] => {
  const [x, y] = ALONG[lane]
  return [...down(lane), [leave(lane), y, lowerZ(lane)], [x, y, lowerZ(lane)], [x, y, to]]
}
/** Prise d'un moteur : sous sa face arrière, sur le côté. Fils nus, puis gaine. */
export const MOTOR_SOCKET = { up: MOTOR.body - 7, out: MOTOR.size / 2 } as const
const motorPlug = (face: Vec, out: Vec, across: Vec, size: Vec): End => ({
  matters: COILS, pins: [-3, -1, 1, 3].map((k): Vec => [face[0] + across[0] * k + out[0] * 4, face[1] + across[1] * k, face[2] + across[2] * k + out[2] * 4]), out,
  grip: [face[0] + out[0] * 16, face[1], face[2] + out[2] * 16], plug: { at: [face[0] + out[0] * 3, face[1], face[2] + out[2] * 3], size },
})
const driveMotor = (k: 1 | -1): End => motorPlug([DRIVE.x, PLATE_BOTTOM + PLATE.thick + MOTOR_SOCKET.up, k * (DRIVE.z - MOTOR_SOCKET.out)], [0, 0, -k], [1, 0, 0], [10, 5, 6])
const headMotor = (): End => motorPlug([-MOTOR_SOCKET.out, HEAD_DRIVE.wing[1] + MOTOR_SOCKET.up, -HEAD_DRIVE.z], [-1, 0, 0], [0, 0, 1], [6, 5, 10])

// ---- contacts ----
/** Contacts de la poutre, au bout gauche : dos du circuit. */
export const SWITCH_X = { x: TRAVEL.x[0] - PLATE.half - PRESSED, y: PLATE_BOTTOM + 5, z: 488 } as const
/** Contact de la tête, au bout avant de la poutre. */
export const SWITCH_Z = { x: 37, y: 136, z: TRAVEL.z[1] + 55 + PRESSED } as const
/** Contacts du capot : x du dehors vers le dedans, hauteur du dos, places. */
export const SWITCH_LID = { x: 966, y: 342 - PRESSED, relay: 300, pause: 250 } as const

const beamContact = (k: 1 | -1): Cable => {
  const { x, y, z } = SWITCH_X
  const end = contactEnd([x + CONTACT.plug, y, k * (z - CONTACT.edge)], [0, 0, -k], [0, 1, 0], [4.6, 8.4, 5])
  const socket = k > 0 ? 'X' : 'Z'
  const board = boardContact(socket)
  const [gx, gy, gz] = board.grip
  // descend dans le bac, passe dessous, remonte dans la boîte par l'avant
  const [under, run, front] = [k > 0 ? -205 : -212, k * 440, k > 0 ? 452 : 463]
  return {
    from: `Contact de la poutre, ${k > 0 ? 'avant' : 'arrière'}`, to: `fin de course ${socket}`, r: 1.4, matter: 'plastique-noir', ends: [{ group: 'fixe', end }, { group: 'fixe', end: board }],
    runs: [{ group: 'fixe', way: [end.grip, [end.grip[0], y, run], [-952, y, run], [-952, under, run], [k > 0 ? 590 : 580, under, run], [k > 0 ? 590 : 580, under, front], [k > 0 ? 590 : 580, k > 0 ? -300 : -292, front], [gx, k > 0 ? -300 : -292, front], [gx, gy, front], [gx, gy, gz]] }],
  }
}
const motorX = (k: 1 | -1): Cable => {
  const lane = k > 0 ? 0 : 2
  const [m, b] = [driveMotor(k), boardMotor(k > 0 ? 'X' : 'Z')]
  const [x, y, z] = m.grip
  const way: Vec[] = k > 0
    ? [...beamRun(lane, z - 12), [x, y, z - 12], m.grip]
    : [...down(lane), [leave(lane), y, lowerZ(lane)], [leave(lane), y, z + 14], [x, y, z + 14], m.grip]
  return {
    from: `Moteur de la poutre, ${k > 0 ? 'avant' : 'arrière'}`, to: k > 0 ? 'X-Motor' : 'Z-Motor', r: 2.5, matter: 'plastique-noir', ends: [{ group: 'poutre', end: m }, { group: 'fixe', end: b }],
    runs: [{ group: 'fixe', way: fromBoard(b, lane) }, { group: 'poutre', way }],
  }
}
const motorZ = (): Cable => {
  const [m, b] = [headMotor(), boardMotor('Y1')]
  const lane = 1
  return {
    from: 'Moteur de la tête', to: 'Y1', r: 2.5, matter: 'plastique-noir', ends: [{ group: 'poutre', end: m }, { group: 'fixe', end: b }],
    runs: [{ group: 'fixe', way: fromBoard(b, lane) }, { group: 'poutre', way: [...down(lane), [leave(lane), m.grip[1], lowerZ(lane)], [leave(lane), m.grip[1], m.grip[2]], m.grip] }],
  }
}
const contactZ = (): Cable => {
  const lane = 4
  const { x, y, z } = SWITCH_Z
  const end = contactEnd([x, y - CONTACT.edge, z - CONTACT.plug], [0, -1, 0], [1, 0, 0], [8.4, 5, 4.6])
  const b = boardContact('Y')
  const [, ay] = ALONG[lane]
  return {
    from: 'Contact de la tête', to: 'fin de course Y', r: 1.4, matter: 'plastique-noir', ends: [{ group: 'poutre', end }, { group: 'fixe', end: b }],
    runs: [{ group: 'fixe', way: fromBoard(b, lane) }, { group: 'poutre', way: [...beamRun(lane, 577), [37, ay, 577], [37, end.grip[1] - 12, 577], [37, end.grip[1] - 12, end.grip[2]], end.grip] }],
  }
}
/** Trois choses vont jusqu'à la tête : le 24 V, le signal, l'air. */
const toHead = (lane: number, across: number, plug: Vec): Cable['runs'] => {
  const [, y] = ALONG[lane]
  const cx = CHAIN_Z.x + across
  // chacun tourne à son tour, puis passe au-dessus du module à sa hauteur : aucun ne se croise
  const order = { 5: 0, 3: 1, 7: 2 }[lane] ?? 0
  const out = [-60, -54, -46][order]
  const [turn, high] = [CHAIN_Z.end + [-34, -42, -51][order], TOP_Z + 34 + order * 8]
  return [
    { group: 'poutre', way: [...beamRun(lane, out), [cx, y, out], [cx, LOW_Z, out], [cx, LOW_Z, CHAIN_Z.fixed]] },
    { group: 'tete', way: [[cx, TOP_Z, CHAIN_Z.end], [cx, TOP_Z, turn], [cx, high, turn], [plug[0], high, turn], [plug[0], high, plug[2]], [plug[0], HEAD_TOP, plug[2]]] },
  ]
}
/** Bas des trois brins au-dessus du module : le reste monte et descend avec lui. */
export const HEAD_TOP = 236
/** Dessus du module : prise à trois broches, embout d'air (depuis l'axe de la poutre et de la tête). */
export const INLETS = { power: [62, -14], signal: [62, 2], air: [62, 22] } as const
const laserPower = (): Cable => {
  const [x, z] = INLETS.power
  const lane = 5
  const at = THROUGH.x + lane * THROUGH.step
  return {
    from: 'Laser, 24 V', to: 'relais', r: 3.5, matter: 'fil-rouge', ends: [],
    runs: [{ group: 'fixe', way: [[RELAYS.x[1], RELAYS.y + 20, RELAYS.z + 14], [RELAYS.x[1], -400, RELAYS.z + 14], [at, -400, RELAYS.z + 14], [at, level(lane), RELAYS.z + 4], [at, level(lane), THROUGH.z], ...climb(lane)] }, ...toHead(lane, -12, [x, 0, z])],
  }
}
const laserSignal = (): Cable => {
  const [x, z] = INLETS.signal
  const b = boardLaser()
  return { from: 'Laser, signal', to: 'TTL', r: 1.8, matter: 'fil-jaune', ends: [{ group: 'fixe', end: b }], runs: [{ group: 'fixe', way: fromBoard(b, 3) }, ...toHead(3, 0, [x, 0, z])] }
}
/** Pompe à air, sur l'étagère. */
export const PUMP = { x: 330, z: -300, size: [125, 70, 120], outlet: -560 } as const
const air = (): Cable => {
  const lane = 7
  const at = THROUGH.x + lane * THROUGH.step
  const [x, z] = INLETS.air
  return { from: 'Tuyau d’air', to: 'pompe', r: 4, matter: 'plastique-blanc', ends: [], runs: [{ group: 'fixe', way: [[PUMP.x, PUMP.outlet, PUMP.z + 40], [PUMP.x, -420, PUMP.z + 40], [at, -420, PUMP.z + 40], [at, -420, THROUGH.z], ...climb(lane)] }, ...toHead(lane, 13, [x, 0, z])] }
}
// ---- sécurité ----
const lidContact = (k: 1 | -1, pause = false): Cable => {
  const { x, y, relay } = SWITCH_LID
  const z = pause ? SWITCH_LID.pause : relay
  const end = contactEnd([k * (x - CONTACT.edge), y + CONTACT.plug, z], [-k, 0, 0], [0, 0, 1], [5, 4.6, 8.4])
  const sx = k * 955
  const top: Vec[] = [end.grip, [sx - k * 14, end.grip[1], z], [sx, end.grip[1] - 22, z]]
  if (pause) {
    const b = boardPair(SOCKETS.probe.x, SOCKETS.probe.signal, SOCKETS.probe.ground)
    const [gx, gy, gz] = b.grip
    return { from: 'Contact de pause du capot', to: 'Probe', r: 1.4, matter: 'plastique-noir', ends: [{ group: 'fixe', end }, { group: 'fixe', end: b }], runs: [{ group: 'fixe', way: [...top, [sx, -345, z], [sx, -345, 440], [gx, -345, 440], [gx, gy, 440], [gx, gy, gz]] }] }
  }
  const t = TERMINALS
  const way: Vec[] = k > 0
    ? [...top, [sx, -300, z], [sx, -300, 428], [t.x + 20, -300, 428], [t.x + 20, t.y + 12, 428], [t.x + 20, t.y + 12, t.z + 22]]
    : [...top, [sx, -198, z], [862, -198, z], [862, -198, 428], [t.x - 18, -290, 428], [t.x - 18, t.y + 12, 428], [t.x - 18, t.y + 12, t.z + 22]]
  return { from: `Contact du capot, ${k > 0 ? 'droite' : 'gauche'}`, to: 'relais', r: 1.4, matter: 'plastique-noir', ends: [{ group: 'fixe', end }], runs: [{ group: 'fixe', way }] }
}
/** Arrêt d'urgence et clé, sur la paroi avant, sous le longeron. */
export const BUTTONS = { stop: 890, key: 810, y: -109, z: WALL.z + WALL.thick } as const
const button = (which: 'stop' | 'key'): Cable => {
  const x = BUTTONS[which]
  const at = TERMINALS.x + (which === 'stop' ? 7 : -5)
  return {
    from: which === 'stop' ? 'Arrêt d’urgence' : 'Clé', to: 'relais', r: 1.8, matter: 'plastique-noir', ends: [],
    runs: [{ group: 'fixe', way: [[x, BUTTONS.y, 552], [x, BUTTONS.y, 540], [x, -280, 540], [at, which === 'stop' ? -310 : -322, 540], [at, which === 'stop' ? -310 : -322, 416], [at, TERMINALS.y + 12, 416], [at, TERMINALS.y + 12, TERMINALS.z + 22]] }],
  }
}
// ---- alimentations : deux blocs fermés, posés sur l'étagère ----
export const BLOCKS = { laser: { x: 330, z: 330, size: [210, 45, 95] }, motors: { x: 330, z: 180, size: [150, 38, 65] } } as const
const FLAT = CASE.y[0] + 14
const brick = (which: 'laser' | 'motors'): Cable => {
  const { x, z, size } = BLOCKS[which]
  const jack: Vec = [bx + SOCKETS.power[0], by - SOCKETS.power[1] - 30, bz + 6.7]
  const from: Vec = [x + size[0] / 2, FLAT, z]
  return which === 'laser'
    ? { from: 'Bloc 24 V du laser', to: 'relais', r: 3.5, matter: 'plastique-noir', ends: [], runs: [{ group: 'fixe', way: [from, [560, FLAT, z], [560, FLAT, 480], [RELAYS.x[0], FLAT, 480], [RELAYS.x[0], FLAT, RELAYS.z + 14], [RELAYS.x[0], RELAYS.y - 18, RELAYS.z + 14]] }] }
    : { from: 'Bloc 24 V des moteurs', to: 'POWER', r: 2.4, matter: 'plastique-noir', ends: [], runs: [{ group: 'fixe', way: [from, [580, FLAT, z], [580, FLAT, 400], [jack[0], FLAT, 400], [jack[0], FLAT, jack[2]], jack] }] }
}
export const JACK = { x: bx + SOCKETS.power[0], top: by - SOCKETS.power[1], z: bz + 6.7, length: 30, radius: 4.2 } as const
export const CABLES: Cable[] = [motorX(1), motorX(-1), motorZ(), beamContact(1), beamContact(-1), contactZ(), laserPower(), laserSignal(), air(), lidContact(1), lidContact(-1), lidContact(1, true), button('stop'), button('key'), brick('laser'), brick('motors')]
