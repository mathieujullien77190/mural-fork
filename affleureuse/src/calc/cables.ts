import { bundle, COILS, CONTACT, contactEnd, lengthOf, MOTOR_PLUG, motorEnd, PAIR, rounded, SOCKETS, type Bundle, type End } from '#lib/hardware'
import type { Vec } from './bolts.ts'
import { BOARD_AT, FENCE, LIFT, PHONE, ROUTER, STICK, SWITCH, TABLE } from './layout.ts'
import { CHARGER, CUBE, PLUG, portOf } from './mains.ts'
import { RUNS, COIL, CORD, FENCE_SWITCH, LIFT_SWITCH, LIFT_WIRES, LOCK_HOLE, LOCK_LANE, LOCK_SWITCH, SOLE, PHONE_AT, PHONE_HOLE, SPOOL } from './plates.ts'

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
const CORNER = 9
type Plain = Omit<Cable, 'wires'>

// ---- côté carte : vue de derrière, donc x retourné ; fiches enfoncées vers l'avant ----
const [PIN_Z, PLUG_Z, GRIP_Z] = [BOARD_AT.z - 11.2, BOARD_AT.z - 7.25, BOARD_AT.z - 26]
/** Profondeur des câbles à travers la fente de la niche, et sous elle, derrière le module. */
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
/** Câbles vendus avec les contacts : blanc (signal), noir (masse) et rouge, sur la broche 5 V de la carte. */
const leads = (e: End): End => {
  const [s, g] = e.pins
  // trois broches côte à côte, le rouge au bout
  const red = s.map((c, i) => 2 * g[i] - c) as Vec
  return { ...e, matters: ['plastique-blanc', 'plastique-noir', 'fil-rouge'], pins: [s, g, red] }
}
const boardContact = (socket: 'X' | 'Y' | 'Z') => leads(boardPair(SOCKETS.contacts[socket], SOCKETS.contacts.signal, SOCKETS.contacts.ground))
/** Longueur des câbles vendus avec les moteurs (« environ 1 m » dans l'annonce) et avec les contacts. */
export const SOLD = 1000
/**
 * Câbles dans la niche, à la demande de l'utilisateur : tous montent contre le mur, devant la tablette, et redescendent chacun par son encoche jusqu'à leur prise. Le surplus fait des boucles sur la tablette.
 * `y` : hauteur sous la niche ; `at` : montée (x, z). Le plus haut entre le plus près du fond : en montant, aucun n'en croise un autre.
 * `kind` : « dessous » : une boucle allongée, quittée par le bas ; « tours » : une de plus, quittée par le haut ; « rond » : deux petits tours à droite ;
 * « court » : ceux qui viennent de droite ont le plus long chemin et presque pas de surplus, ils passent par-dessus sans boucle. `in` : hauteur où les autres entrent, le plus au fond le plus bas.
 */
const RACK = [
  { id: 'contact -1', at: [-58, -303], in: -104, r: 1.4, kind: 'dessous' },
  { id: 'contact 0', at: [-58, -306.6], in: -101, r: 1.4, kind: 'dessous' },
  { id: 'moteur 0', at: [-58, -311.2], in: -97, r: 2.5, kind: 'tours' },
  { id: 'moteur -1', at: [-65.5, -314.5], in: -92, r: 2.5, kind: 'rond' },
  { id: 'zéro', at: [-58, -299], in: 0, r: 1.4, kind: 'court' },
  { id: 'contact 1', at: [-65.5, -303.5], in: 0, r: 1.4, kind: 'court' },
  { id: 'moteur 1', at: [-65.5, -308.5], in: 0, r: 2.5, kind: 'court' },
] as const
type Lane = (typeof RACK)[number]['id']
const EXTRA = { dessous: 0.8, tours: 1.4, rond: 2.7, court: 0 } as const
/** Place de chacun sur la tablette : début et fin de ses boucles (z). */
export const LANES = RACK.reduce<((typeof RACK)[number] & { z: number; end: number })[]>((list, c) => {
  const last = list[list.length - 1]
  const z = last ? last.end - last.r - c.r - 0.4 : -242.6 - c.r
  return [...list, c.kind === 'court' ? { ...c, z: last.end, end: last.end } : { ...c, z, end: z - (2 * c.r + 0.4) * EXTRA[c.kind] }]
}, [])
const lane = (id: Lane) => LANES.find((c) => c.id === id)!
/** De la hauteur de son étage, sous la niche, à sa prise `b`. `t`, de 0 à 1 : du plus court au plus long. */
const climb = (id: Lane, { grip: [goal, y, z] }: End, t: number): Vec[] => {
  const c = lane(id)
  // `x` : son encoche ; `goal` : sa prise, en dessous
  const [x] = COIL.notches[id]
  const [cx, cz] = c.at
  const from = RUNS.gate[id]
  const down: Vec[] = [[x, COIL.floor - 4, COIL.drop], [goal, y, COIL.drop], [goal, y, z]]
  if (c.kind === 'court') {
    // au-dessus de sa prise, il revient dans son encoche ; s'il lui reste du fil, il fait un aller-retour plus loin
    const low = c.r > 2 ? -86.5 : -88
    // le contact de droite redescend toujours avant sa prise : le zéro passe au-dessus
    const right = id === 'contact 1'
    const high = id === 'zéro' ? -82 : right ? -76 + 20 * t : low + Math.min(1, 3 * t) * (COIL.top - low)
    const more = right ? 0.1 + 44 * t : id === 'zéro' ? 0 : Math.max(0, 3 * t - 1) * 8
    const over: Vec[] = more ? [[x + 14 + more, high, cz], [x + 14 + more, low, cz], [x, low, cz]] : [[x, high, cz]]
    return [[cx, from, cz], [cx, high, cz], ...over, [x, -113, COIL.drop], ...down]
  }
  const round = c.kind === 'rond'
  const r = round ? 8 + 10 * t : COIL.radius - (c.kind === 'tours' ? 0.5 : 0)
  const long = round ? 0 : t * COIL.long
  const [left, up] = [COIL.x + COIL.radius, COIL.top]
  // arcs comptés en tours, depuis la gauche, dans le sens des aiguilles d'une montre
  const arc = (mid: number, from: number, to: number): [number, number][] => Array.from({ length: Math.round((to - from) * 24) }, (_, i) => {
    const a = (from + (i + 1) / 24) * 2 * Math.PI
    return [mid - r * Math.cos(a), up - r + r * Math.sin(a)]
  })
  const [far, low] = [left + long, up - 2 * r]
  const loop: [number, number][] = [[far, up], ...arc(far, 0.25, 0.75), [left, low], ...arc(left, 0.75, 1.25)]
  const flat: [number, number][] = [
    [COIL.enter, c.in], [COIL.enter, up],
    ...(round ? [[x - r, up] as [number, number], ...arc(x - r, 0.25, 2.5)]
      : c.kind === 'tours' ? [...loop, [x - 24, up] as [number, number]]
      : [[far, up] as [number, number], ...arc(far, 0.25, 0.75), [x + 24, low] as [number, number]]),
  ]
  // le petit tour n'avance vers le couvercle qu'en tournant : ses deux tours se touchent sans se chevaucher
  const run = flat.reduce<number[]>((n, p, i) => [...n, i > (round ? 2 : 0) ? n[i - 1] + Math.hypot(p[0] - flat[i - 1][0], p[1] - flat[i - 1][1]) : 0], [])
  // « tours » traverse plus haut, dans le petit tour du suivant
  const middle = c.kind === 'tours' ? -71 : COIL.top - COIL.radius
  return [
    [cx, from, cz], [cx, c.in, cz], ...(round ? [[-56, c.in, cz + 6]] as Vec[] : []), [COIL.enter, c.in, COIL.front + 4], ...flat.map(([u, v], i): Vec => [u, v, c.z + ((c.end - c.z) * run[i]) / run[run.length - 1]]),
    ...(round ? [[x, up - r - 8, c.end], [x, -110, COIL.drop]] as Vec[] : [[x, middle, c.end - 1], [x, middle, COIL.drop]] as Vec[]), ...down,
  ]
}
/** Donne au câble la longueur vendue. */
const fit = (c: Omit<Plain, 'way'>, way: (t: number) => Vec[]): Plain => {
  let [low, high] = [0, 1]
  for (let i = 0; i < 20; i++) {
    const t = (low + high) / 2
    if (lengthOf(bundle(c.ends[0], c.ends[1], way(t), c.r, BEND).centre) < SOLD) low = t
    else high = t
  }
  return { ...c, way: way(low) }
}

// ---- côté machine ----
const liftMotor = (): Plain => {
  const [a, b] = [motorEnd([0, LIFT.motor - MOTOR_PLUG.down, LIFT.z - MOTOR_PLUG.face], [0, 0, -1], [1, 0, 0], [13.6, 4, 5]), boardMotor('Z')]
  const y = a.grip[1]
  const to = RUNS.gate['moteur 0']
  return fit({ from: 'Moteur de la hauteur', socket: 'Z-Motor', r: 2.5, ends: [a, b] }, (r) => [[LIFT_WIRES.motor, y, -165], [LIFT_WIRES.motor, y, -180], [RUNS.niche, to, -200], [RUNS.niche, to, lane('moteur 0').at[1]], ...climb('moteur 0', b, r)])
}
const liftContact = (): Plain => {
  const base = LIFT.home + LIFT.foot - SWITCH.high
  const [a, b] = [leads(contactEnd([LIFT_SWITCH[0] - CONTACT.edge, base + CONTACT.plug, LIFT_SWITCH[1]], [-1, 0, 0], [0, 0, 1], [5, 4.6, 8.4])), boardContact('Z')]
  const [, y, z] = a.grip
  const to = RUNS.gate['contact 0']
  return fit({ from: 'Contact de la hauteur', socket: 'fin de course Z', r: 1.4, ends: [a, b] }, (r) => [[-112, y, z], [-112, -304, z], [-112, -304, -115], [LIFT_WIRES.contact, LIFT_WIRES.y, -135], [LIFT_WIRES.contact, LIFT_WIRES.y, -168], [RUNS.niche, to, -196], [RUNS.niche, to, lane('contact 0').at[1]], ...climb('contact 0', b, r)])
}
/** Descente commune, contre le fond, puis l'entrée de la niche. */
const drop = (id: keyof typeof RUNS.down, y: number): Vec[] => [[RUNS.down[id], y, RUNS.back], [RUNS.down[id], RUNS.gate[id], RUNS.back]]
const fenceMotor = (k: 1 | -1): Plain => {
  const [a, b] = [motorEnd([k * (FENCE.x - MOTOR_PLUG.face), FENCE.y, FENCE.motor - MOTOR_PLUG.down], [-k, 0, 0], [0, k, 0], [5, 13.6, 4]), boardMotor(k > 0 ? 'X' : 'Y1')]
  const x = k * 239
  const way: Vec[] = k > 0
    ? [[x, FENCE.y, RUNS.back], [x, RUNS.over.y, RUNS.back], [x - 24, RUNS.over.y, RUNS.over.motor], [RUNS.down['moteur 1'], RUNS.over.y, RUNS.over.motor], ...drop('moteur 1', -62)]
    : [[x, FENCE.y, RUNS.back], [x, RUNS.left.motor, RUNS.back], ...drop('moteur -1', RUNS.left.motor)]
  return fit({ from: `Moteur de la butée, ${k > 0 ? 'droite' : 'gauche'}`, socket: k > 0 ? 'X-Motor' : 'Y1', r: 2.5, ends: [a, b] }, (r) => [[x, FENCE.y, a.grip[2]], ...way, ...climb(`moteur ${k}`, b, r)])
}
const fenceContact = (k: 1 | -1): Plain => {
  const [a, b] = [leads(contactEnd([k * (FENCE_SWITCH[0] - CONTACT.edge), FENCE_SWITCH[1], FENCE.bearing + CONTACT.plug], [-k, 0, 0], [0, 1, 0], [5, 8.4, 4.6])), boardContact(k > 0 ? 'X' : 'Y')]
  const [, y, z] = a.grip
  const x = k > 0 ? 208 : -210
  const way: Vec[] = k > 0
    ? [[222.5, y, z], [222.5, y, -199], [x, y, -199], [x, RUNS.over.y, -199], [x, RUNS.over.y, RUNS.over.contact], [RUNS.down['contact 1'], RUNS.over.y, RUNS.over.contact], ...drop('contact 1', -62)]
    : [[x, y, z], [x, RUNS.left.contact, z - 20], [x, RUNS.left.contact, RUNS.back], ...drop('contact -1', RUNS.left.contact)]
  return fit({ from: `Contact de la butée, ${k > 0 ? 'droite' : 'gauche'}`, socket: `fin de course ${k > 0 ? 'X' : 'Y'}`, r: 1.4, ends: [a, b] }, (r) => [...way, ...climb(`contact ${k}`, b, r)])
}
/** Contre le fond, à gauche de la niche : les deux fils du zéro se séparent ici, le bleu vers le devant, le noir vers le haut. `zero.ts` les continue. */
export const SPLIT: Vec = [-150, RUNS.low, RUNS.back]
export const PROBE_END: End = {
  matters: PAIR, pins: [1, -1].map((k): Vec => [SPLIT[0], SPLIT[1] + k * 0.9, SPLIT[2]]), out: [1, 0, 0],
  grip: [SPLIT[0] + 12, SPLIT[1], SPLIT[2]], plug: { at: [0, 0, 0], size: [0, 0, 0] },
}
const probe = (): Plain => {
  const b = boardPair(SOCKETS.probe.x, SOCKETS.probe.signal, SOCKETS.probe.ground)
  return { from: 'Plaque et pince de zéro', socket: 'Probe', r: 1.4, ends: [b], way: [...drop('zéro', RUNS.low), ...climb('zéro', b, 0.1)] }
}
/** Fiche ronde coudée de l'alimentation, d'après l'annonce : axe ; `y` : hauteur de son câble, qui part vers l'arrière ; `down` : corps ; `length` : de l'axe au bout du manchon. */
export const JACK = { x: -SOCKETS.power[0], z: BOARD_AT.z - 6.7, top: BOARD_AT.y - SOCKETS.power[1], y: BOARD_AT.y - SOCKETS.power[1] - 11, down: 11, length: 13, radius: 4.5 } as const
/** Rouleau : `turns` tours en `layers` couches, vers le centre puis en revenant, à partir de l'angle `from` (en tours). `z` : milieu de la première couche et de la dernière. */
const coil = ({ x, y, z, r, turns, pitch, layers, from }: { x: number; y: number; z: readonly [number, number]; r: number; turns: number; pitch: number; layers: number; from: number }): Vec[] => {
  const each = turns / layers
  return Array.from({ length: Math.round(turns * 24) + 1 }, (_, i): Vec => {
    const t = i / 24
    const layer = Math.min(layers - 1, Math.floor(t / each))
    const within = t - layer * each
    const a = 2 * Math.PI * (from + t)
    const now = r - pitch * (layer % 2 ? each - within : within)
    // on change de couche en un quart de tour
    const climb = layer < layers - 1 && within > each - 0.25 ? (within - each + 0.25) * 4 : 0
    return [x + now * Math.cos(a), y + now * Math.sin(a), z[0] + ((z[1] - z[0]) * (layer + climb)) / (layers - 1)]
  })
}
/** Valeur, entre `low` et `high`, qui donne la longueur `goal`. */
const grow = (low: number, high: number, length: (v: number) => number, goal: number): number => {
  for (let i = 0; i < 20; i++) {
    const v = (low + high) / 2
    if (length(v) < goal) low = v
    else high = v
  }
  return low
}
/** Câble 20 V vendu : 2 m. Il en faut 25 cm : le reste est roulé contre le fond de la niche, côté chargeur. */
export const POWER = { length: 2000, x: SPOOL.x, y: SPOOL.y, z: [-238.7, -258.7], turns: 14.5, pitch: 3.8 } as const
const powerWay = (r: number): Vec[] => [
  [JACK.x, JACK.y, JACK.z - JACK.length], [JACK.x, JACK.y, -280], [46, -206, -300], [90, -206, -300], [96, -190, -270], [98, POWER.y - r, POWER.z[0]],
  ...coil({ ...POWER, r, layers: 6, from: -0.25 }),
  [94, POWER.y + r + 2, POWER.z[1]], [88, -108, -285], [88, -84, portOf(CHARGER)[2]], portOf(CHARGER),
]
const POWER_RADIUS = grow(16, 34, (r) => lengthOf(rounded(powerWay(r), BEND)), POWER.length)
/** Prise du plateau : son câble de 30 cm, combien il descend avant de remonter. Câble du dessus : 50 cm vendus, moins ses deux fiches. */
const PHONE_DIP = 62
const PHONE_CORD = 460
const power = (): Plain => ({
  from: 'Câble 20 V', socket: 'POWER', r: 1.8, ends: [],
  // par le trou de la cloison, puis le surplus roulé contre le fond de la niche
  way: powerWay(POWER_RADIUS),
})
/** Câble 230 V de l'affleureuse, à la hauteur `h` : la partie qui bouge, de la machine au rouleau. Elle passe à droite du module, sans toucher l'établi. */
export const routerLoop = (h: number): Vec[] => {
  const end = h - STICK - ROUTER.collet - ROUTER.length
  const low = -304 + CORD.radius
  const back = -ROUTER.cordBack
  const side = SPOOL.x + SPOOL_RADIUS
  return [[0, end, back], [0, end - 28, back], [60, end - 42, 20], [CORD.x - 4, low, -80], [side, low, -165], [side, -270, -208], [side, -240, -208], [side, SPOOL.y - 30, SPOOL.z[0]]]
}
/** La partie fixe : le rouleau, puis la niche par-dessous, jusqu'à la prise du bas. `r` : rayon du tour de dehors. */
const spooled = (r: number): Vec[] => {
  const roll = coil({ ...SPOOL, r, layers: 2, from: 0 })
  return [[SPOOL.x + r, SPOOL.y - 30, SPOOL.z[0]], ...roll, [130, SPOOL.y - r - 2, SPOOL.z[1]], [134, -236, -208], [132, -274, -208], [140, -276, -262], [141, -250, -284], [142, -205, -325], [PLUG.x, PLUG.y - 12, -325], [PLUG.x, PLUG.y, PLUG.end]]
}
/** Rayon du rouleau qui donne au câble sa longueur : la partie qui bouge fait 430 mm, 25 de plus quand l'affleureuse est tout en haut. */
const SPOOL_RADIUS: number = grow(40, 62, (r) => lengthOf(rounded(spooled(r), 22)) + 430, CORD.length)
export const routerSpool = (): Vec[] => spooled(SPOOL_RADIUS)
/** Le câble entier. */
export const routerCord = (h: number): Vec[] => [...routerLoop(h), ...routerSpool().slice(1)]
/** Prise du plateau : ses hauteurs (dessous du corps, haut de la fiche branchée dessus). */
export const SOCKET = { bottom: -31, plug: 25 } as const
/** Du chargeur du téléphone à la prise du plateau, tout droit, dans la niche. Ne bouge pas. */
export const phoneFeed = (): Vec[] => {
  const { x, z } = PHONE_HOLE
  const [from, back] = [portOf(CUBE), portOf(CUBE)[2]]
  // le câble vendu avec la prise fait 30 cm : il descend et remonte
  return [from, [112, CUBE.y, back], [112, CUBE.y - PHONE_DIP, back], [112, CUBE.y - PHONE_DIP, back + 24], [112, CUBE.y, back + 24], [x, CUBE.y + 24, z], [x, SOCKET.bottom, z]]
}
/** Câble court, butée à `d` : de la prise du plateau au téléphone. Il se pose sur le plateau quand la butée s'éloigne. */
export const phoneCord = (d: number): Vec[] => {
  const { x, z } = PHONE_HOLE
  const port = PHONE_AT.z - d
  const up = PHONE_AT.y + PHONE.thick / 2
  const top = SOCKET.plug + 21
  const low = top - 36 * Math.min(1, (-134 - d - z) / 100)
  // le câble vendu fait 50 cm, fiches comprises : ce qui dépasse fait une boucle à droite, posée sur le plateau
  const way = (b: number): Vec[] => [[x, SOCKET.plug, z], [x, top, z], [x + 14, top, z + 16], [136 + b, low, Math.min(-140 - d, z + 40)], [136 + b, low, -118 - d], [130, up, port - 12], [115, up, port], [PHONE.length / 2, up, port]]
  return way(grow(0, 170, (b) => lengthOf(rounded(way(b), 12)), PHONE_CORD))
}
// ---- contacts du blocage : ils suivent la butée. Deux connecteurs à levier (Wago), sur sa semelle, les mettent en parallèle : deux fils seulement en repartent, à la demande de l'utilisateur ----
// ils traînent sur le plateau, puis passent par `LOCK_HOLE`, jusqu'à la prise I2C
const LOCK_PAIR: End['matters'] = ['plastique-blanc', 'plastique-noir']
const LOCK_R = 1.4
/** Deux fils qui arrivent au point `p`, écartés de `half` de chaque côté ; `out` : d'où ils viennent. */
const seam = (p: Vec, out: Vec, across: Vec, half = 0.7): End => ({
  matters: LOCK_PAIR, pins: [1, -1].map((k) => p.map((c, i) => c + k * half * across[i]) as Vec), out, grip: p.map((c, i) => c + 3 * out[i]) as Vec, plug: { at: [0, 0, 0], size: [0, 0, 0] },
})
/** Connecteur à levier de trois entrées (Wago 221-413, à l'idée de l'utilisateur), cotes à 0,5 mm près : longueur, largeur, épaisseur ; écart de ses entrées. */
export const WAGO = { long: 18.5, wide: 18.7, thick: 8.4, pitch: 5.9 } as const
/** Les deux, un pour les blancs, un pour les noirs, debout côte à côte, leviers dehors, collés contre le dos de la butée, entrées vers l'arrière : les fils partent droit vers le trou, à la demande de l'utilisateur ; butée à 0. */
export const LOCK_JOIN = { at: [LOCK_HOLE[0], SOLE + WAGO.wide / 2, -20 - WAGO.long / 2] as Vec, size: [2 * WAGO.thick, WAGO.wide, WAGO.long] as Vec } as const
/** Broches de la prise I2C, vue de derrière : `SCL` (signal) et `G`. Entre les deux, `SDA` reste vide : elle sert au démarrage de la carte. */
export const I2C = { x: -16.8, scl: BOARD_AT.y + 17.7, sda: BOARD_AT.y + 20.2, ground: BOARD_AT.y + 22.7 } as const
/** Leurs entrées, vers l'arrière : `level` -1, 0 ou 1, de bas en haut. */
const entry = (level: number): End => seam([LOCK_JOIN.at[0], LOCK_JOIN.at[1] + level * WAGO.pitch, LOCK_JOIN.at[2] - WAGO.long / 2], [0, 0, -1], [1, 0, 0], WAGO.thick / 2)
/** Un contact, butée à 0, et ses fils jusqu'aux connecteurs, à travers les équerres et le carter. */
export const lockLead = (k: 1 | -1): { end: End; wires: Bundle } => {
  const end: End = { ...contactEnd([k * (LOCK_SWITCH.x - CONTACT.edge), SOLE + CONTACT.plug, LOCK_SWITCH.z], [-k, 0, 0], [0, 0, 1], [5, 4.6, 8.4]), matters: LOCK_PAIR }
  const { y, z } = LOCK_LANE
  // celui de gauche en bas, celui de droite au milieu, le départ en haut : rien ne se croise
  const to = entry(k > 0 ? 0 : -1)
  const [x, high] = to.grip
  const into: Vec[] = k > 0 ? [[160, y, z], [120, high, z + 10], [x, high, z + 10], [x, high, z + 25]] : [[x - 12, y, z], [x, high, z], [x, high, z + 25]]
  return { end, wires: bundle(end, to, [[k * 222, SOLE + CONTACT.plug, LOCK_SWITCH.z], [k * 216, y, z], ...into], LOCK_R, 9) }
}
/** Là où les deux fils quittent la butée, à 0, au-dessus de la semelle, et là où ils entrent dans le plateau. */
const LEAVE: Vec = [LOCK_HOLE[0], 30, -108]
const HOLE: Vec = [LOCK_HOLE[0], 0, LOCK_HOLE[1]]
/** Des connecteurs au dos de la semelle, butée à 0. */
export const lockTail = (): Bundle => {
  const from = entry(1)
  const [x, y, z] = LEAVE
  return bundle(from, seam(LEAVE, [0, 0, -1], [1, 0, 0]), [[x, from.grip[1], LOCK_LANE.z], [x, y, z + 10]], LOCK_R, 9)
}
/** Leur chemin sur le plateau, butée à `d`. `b` : de combien il s'écarte à gauche ; 0 : au plus court. */
const lockWay = (d: number, b: number): Vec[] => {
  const [x, y, z0] = LEAVE
  const [hx, , hz] = HOLE
  const [z, flat, t] = [z0 - d, 1.8, Math.min(1, b / 45)]
  const mix = (from: number, to: number) => from + (to - from) * t
  // tendu, il arrive au trou de face ; avec du mou, de côté, après une boucle ronde
  const [u, v] = [-Math.sin((t * Math.PI) / 2), Math.cos((t * Math.PI) / 2)]
  return [
    [x, y, z - 10], [x, flat, z - 14], [mix((x + hx) / 2, hx - b), flat, mix((z + hz) / 2 + 5, z - 14)], [mix((x + hx) / 2, hx - b), flat, mix((z + hz) / 2 - 5, hz)],
    [hx + 22 * u, flat, hz + 22 * v], [hx + 11 * u, 13, hz + 11 * v], [hx, 13, hz],
  ]
}
const lockLong = (d: number, b: number) => lengthOf(rounded([[LEAVE[0], LEAVE[1], LEAVE[2] - d], ...lockWay(d, b), HOLE], 14))
/** Mou posé sur le plateau, au plus court, à la demande de l'utilisateur : la butée tout devant le tend presque. */
export const LOCK_SLACK = Math.ceil(lockLong(FENCE.min, 0)) + 5
/** Le seul morceau qui bouge, butée à `d`. */
export const lockLoop = (d: number): Bundle => {
  const b = grow(0, 190, (v) => lockLong(d, v), LOCK_SLACK)
  return bundle(seam([LEAVE[0], LEAVE[1], LEAVE[2] - d], [0, 0, -1], [1, 0, 0]), seam(HOLE, [0, 1, 0], [0, 0, 1]), lockWay(d, b), LOCK_R, 14)
}
/** Du plateau à la prise I2C : devant les autres fils, au-dessus de la carte, puis droit sur ses broches. */
export const lockDrop = (): { end: End; wires: Bundle } => {
  const [x, , z] = HOLE
  const y = (I2C.scl + I2C.ground) / 2
  const end: End = { matters: LOCK_PAIR, pins: [I2C.scl, I2C.ground].map((v): Vec => [I2C.x, v, PIN_Z]), out: OUT, grip: [I2C.x, y, GRIP_Z], plug: { at: [I2C.x, y, PLUG_Z], size: [2.4, 7.4, 14] } }
  return { end, wires: bundle(seam(HOLE, [0, -1, 0], [0, 0, 1]), end, [[x, -20, z], [x, -135, z], [I2C.x, -135, z], [I2C.x, y, z], [I2C.x, y, GRIP_Z]], LOCK_R, 10) }
}
/** Raccord des deux fils Dupont, dans la niche : milieu et tailles. */
export const LOCK_SPLICE = { at: [LOCK_HOLE[0], -100, LOCK_HOLE[1]] as Vec, size: [5, 14, 5] as Vec } as const
/** Câbles, de la machine à la carte. Aucun ne bouge, sauf ceux du blocage, à part. */
export const CABLES: Cable[] = [liftMotor(), fenceMotor(1), fenceMotor(-1), liftContact(), fenceContact(1), fenceContact(-1), probe(), power()].map((c) => {
  const [a, b] = c.ends.length === 1 ? [PROBE_END, c.ends[0]] : c.ends
  if (!a) return c
  // les fils du zéro, fins, tournent serré : ils suivent les angles
  const wires = bundle(a, b, c.way, c.r, c.socket === 'Probe' ? CORNER : BEND)
  return { ...c, wires }
})
/** Milieu d'un câble, virages compris. */
export const centreOf = (c: Cable): Vec[] => c.wires?.centre ?? rounded(c.way, BEND)
