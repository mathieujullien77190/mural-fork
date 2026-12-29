import { BLOCK, BOARD_AT, CASE, COLLAR_HOLE, FEET, FENCE, GAUGE, INSERT, LIFT, NICHE, NUT8, PHONE, PLY, RAIL, ROUTER, SWITCH, TABLE } from './layout.ts'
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
  /** Creux rond qui ne traverse pas, depuis la face la plus haute : centre, rayon, profondeur. */
  sunk?: [number, number, number, number]
}

type Tab = [from: number, to: number, out: number]
const box = (u0: number, v0: number, u1: number, v1: number): Point[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
/** Rang d'un point où le contour repart sur ses pas, ou -1. */
export const spike = (line: Point[]): number => line.findIndex(([u, v], i) => {
  const [a, b] = [line.at(i - 1)!, line[(i + 1) % line.length]]
  const [p, q, r, s] = [u - a[0], v - a[1], b[0] - u, b[1] - v]
  return Math.abs(p * s - q * r) < 1e-9 && p * r + q * s <= 0
})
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
  const line = raw.filter((p, i) => {
    const q = raw[(i + 1) % raw.length]
    return p[0] !== q[0] || p[1] !== q[1]
  })
  // et le contour y fait l'aller-retour : une paroi sans épaisseur, qui scintille en 3D
  for (let i = spike(line); i >= 0; i = spike(line)) line.splice(i, 1)
  return line
}
/** Un tenon le long d'un bord, de `a` à `b`, sorti de `out`. */
const tab = (a: Point, b: Point, [u, v]: Point): Point[] => [a, [a[0] + u, a[1] + v], [b[0] + u, b[1] + v], b]
const arc = (r: number, from: number, to: number, n: number): Point[] => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(from + ((to - from) * i) / n), r * Math.sin(from + ((to - from) * i) / n)])
/** Arrondit les coins donnés d'un contour : place du coin, rayon. Butée : 8 mm au plus, jamais sur la face ni en haut des bras, au choix de l'utilisateur. */
const soften = (line: Point[], corners: [number, number, number][]): Point[] => {
  for (const [u, v] of corners) if (!line.some((p) => p[0] === u && p[1] === v)) throw new Error(`pas de coin en ${u}, ${v}`)
  return line.flatMap((p, i): Point[] => {
    const r = corners.find(([u, v]) => p[0] === u && p[1] === v)?.[2]
    if (!r) return [p]
    const way = (q: Point) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { l, u: (q[0] - p[0]) / l, v: (q[1] - p[1]) / l } }
    const [a, b] = [way(line[(i + line.length - 1) % line.length]), way(line[(i + 1) % line.length])]
    const half = Math.acos(a.u * b.u + a.v * b.v) / 2
    const back = r / Math.tan(half)
    if (back > a.l || back > b.l) throw new Error(`arrondi trop grand en ${p}`)
    // centre sur la bissectrice, puis arc d'un point de contact à l'autre
    const mid = Math.hypot(a.u + b.u, a.v + b.v)
    const [cu, cv] = [a.u + b.u, a.v + b.v].map((k, n) => p[n] + (k / mid) * (r / Math.sin(half)))
    const angle = (w: { u: number; v: number }) => Math.atan2(p[1] + w.v * back - cv, p[0] + w.u * back - cu)
    const from = angle(a)
    const turn = Math.atan2(Math.sin(angle(b) - from), Math.cos(angle(b) - from))
    return arc(r, from, from + turn, 8).map(([u, v]): Point => [cu + u, cv + v])
  })
}
const both = (t: Tab[]): Tab[] => t.flatMap(([a, b, h]): Tab[] => [[a, b, h], [-b, -a, h]])
const square = (u: number, v: number, d: number, r: number): [number, number, number][] => [[u - d, v - d, r], [u + d, v - d, r], [u + d, v + d, r], [u - d, v + d, r]]
/** Le même, de l'autre côté de l'axe. */
const flip = (p: Plate, label: string): Plate => {
  const m = ([u, v]: Point): Point => [p.plane === 'zy' ? u : -u, v]
  return { ...p, label, from: p.plane === 'zy' ? -p.from - p.t : p.from, outline: p.outline.map(m), round: p.round.map(([u, v, r]) => [...m([u, v]), r]), slots: p.slots.map((s) => s.map(m)) }
}

const T = PLY
/** Deux couches collées : côtés, dos, bandeau, traverse et butée. */
const D = 2 * T
/** Dedans du caisson : entre les côtés (x), et derrière le bandeau (z). */
export const INNER = CASE.side - D
const lip = CASE.front - D
/** Faces qui portent les rails et les patins : elles ne bougent pas avec l'épaisseur. */
const [RAIL_FACE, BLOCK_FACE] = [-73, -60]
/** Devant de la plaque du chariot ; dessous du collier, au-dessus des vis des patins. */
const [FRONT, COLLAR] = [BLOCK_FACE + T, -128]
/** Dessus des porte-écrous : la bride de l'écrou s'y pose. */
export const NUT_FACE = { lift: -160, fence: -56 } as const
/** Dessus de la semelle de la butée. */
export const SOLE = 1 + D
const M3 = 1.6
/** Coupe droite, à u ou v constant ; deux bornes de plus : seulement les morceaux entre elles, sur l'autre axe. */
type Cut = ['u' | 'v', number, number?, number?]
/** Le morceau d'une planche d'un côté d'une coupe droite. Une fente traversée devient une encoche. */
const clip = (p: Plate, [axis, at]: Cut, side: 1 | -1): Plate => {
  const [a, b] = axis === 'u' ? [0, 1] : [1, 0]
  const gap = (q: Point) => side * (q[a] - at)
  const chains: Point[][] = []
  const whole: Point[][] = []
  for (const line of [p.outline, ...p.slots]) {
    const crossed: { point: Point; next: number; enters: boolean }[] = []
    line.forEach((q, i) => {
      const r = line[(i + 1) % line.length]
      if (gap(q) === 0) throw new Error(`${p.label} : coupe sur un coin`)
      if (gap(q) > 0 === gap(r) > 0) return
      const c: Point = [0, 0]
      c[a] = at
      c[b] = q[b] + ((r[b] - q[b]) * (at - q[a])) / (r[a] - q[a])
      crossed.push({ point: c, next: i + 1, enters: gap(r) > 0 })
    })
    if (!crossed.length && gap(line[0]) > 0) whole.push(line)
    crossed.forEach((from, i) => {
      if (!from.enters) return
      const to = crossed[(i + 1) % crossed.length]
      const chain = [from.point]
      for (let k = from.next % line.length; k !== to.next % line.length; k = (k + 1) % line.length) chain.push(line[k])
      chains.push([...chain, to.point])
    })
  }
  // le long de la coupe, le bois va d'un passage impair au suivant
  const ends = chains.flatMap((c, i) => [{ i, first: true, w: c[0][b] }, { i, first: false, w: c[c.length - 1][b] }]).sort((x, y) => x.w - y.w)
  const outline: Point[] = []
  let at0 = ends[0]
  for (let n = 0; n < chains.length; n++) {
    const c = chains[at0.i]
    outline.push(...(at0.first ? c : [...c].reverse()))
    const out = ends.findIndex((e) => e.i === at0.i && e.first !== at0.first)
    at0 = ends[out % 2 ? out - 1 : out + 1]
    if (at0 === ends[0] && n < chains.length - 1) throw new Error(`${p.label} : la coupe fait plus de deux morceaux`)
  }
  if (p.round.some(([u, v, r]) => Math.abs(gap([u, v])) < r)) throw new Error(`${p.label} : coupe dans un trou`)
  return { ...p, outline, slots: whole, round: p.round.filter(([u, v]) => gap([u, v]) > 0) }
}
/** Goujon : tourillon de 8 mm qui traverse les deux couches, au ras. `from` : son bout le plus bas sur le troisième axe. */
export interface Dowel { part: string; group: Moving; plane: Plane; from: number; u: number; v: number; length: number }
export const DOWEL = { radius: 4, length: D } as const
export const DOWELS: Dowel[] = []
/** Grande planche : deux couches collées, goujonnées sauf le plateau, chacune en morceaux qui passent sur la machine, joints décalés d'une couche à l'autre. */
const doubled = (base: Pick<Plate, 'label' | 'part' | 'group' | 'plane'>, dowels: Point[], layers: (Pick<Plate, 'from' | 'outline' | 'round' | 'slots'> & { name: string; cuts: Cut[] })[]): Plate[] => {
  const from = Math.min(...layers.map((l) => l.from))
  DOWELS.push(...dowels.map(([u, v]) => ({ part: base.part, group: base.group, plane: base.plane, from, u, v, length: DOWEL.length })))
  return layers.flatMap(({ name, cuts, ...l }) => {
    const whole: Plate = { ...base, ...l, t: T, round: [...l.round, ...dowels.map(([u, v]): [number, number, number] => [u, v, DOWEL.radius])] }
    const pieces = cuts.reduce((list, cut) => list.flatMap((q) => {
      const [axis, at, low = -Infinity, high = Infinity] = cut
      const [w, other] = [0, 1].map((k) => q.outline.map((o) => o[axis === 'u' ? k : 1 - k]))
      return Math.min(...w) < at && Math.max(...w) > at && Math.min(...other) >= low && Math.max(...other) <= high ? [clip(q, cut, -1), clip(q, cut, 1)] : [q]
    }), [whole])
    return pieces.map((q, i) => ({ ...q, label: `${base.label}, ${name} ${i + 1}` }))
  })
}
const mirrored = (list: Point[]): Point[] => list.flatMap(([u, v]): Point[] => (u ? [[u, v], [-u, v]] : [[u, v]]))
const M4 = 2.2
const [W, back, front, floor, under] = [TABLE.half, TABLE.back, TABLE.front, TABLE.floor, -TABLE.thick]
/** Place des tenons dans la couche du dessous du plateau. */
const SIDE_TABS: Tab[] = [[-300, -240, T], [-60, 0, T], [100, 150, T]]
const LONG_TABS: Tab[] = both([[120, 200, T]])
const BACK_TABS: Tab[] = [[-300, -240, D], [-180, -140, D]]
/** Accroche des câbles de la hauteur, dans une languette au bas du dos du module : deux trous (x), à la même hauteur ; leur fiche y passe. */
export const LIFT_WIRES = { motor: 0, contact: -30, y: -315.3 } as const
/** Contour de la niche, coins ronds, rentré de `d`. */
const opening = (d: number): Point[] => {
  const [a, b, c, e] = [NICHE.left + d, NICHE.low + d, NICHE.right - d, NICHE.high - d]
  const r = d ? 6 : LID_CORNER
  return soften(box(a, b, c, e), [[a, b, r], [c, b, r], [c, e, r], [a, e, r]])
}
/** Tenons des crochets à câbles, dans la couche de dedans : le long des côtés (z), puis sur le dos (x, y). */
const SIDE_HOOKS = [30, -60, -165]
const DOS_TABS: Point[] = [[190, -292], [190, -323], [-5, -307], [-108, -340], [-160, -340]]
const NICHE_TABS: Tab[] = [[-30, 30, T], [130, 170, T]]
/** Fond de la niche : ses tenons dans les parois (y). Le morceau du 230 V a les siens dans la grande joue, à d'autres hauteurs que l'autre, qui la traverse au même endroit. */
const BACK_TAB: Tab = [-180, -120, T]
const MAINS_TABS: Point[] = [[-235, -195], [-105, -65]]
/** Dessus et dessous de la niche : tenon dans le dos (x). */
const SHELF_TAB: Tab = [115, 175, T]
/**
 * Grandes joues, à l'idée de l'utilisateur : une planche de chaque côté, des rails de la hauteur au dos du caisson, à la fois joue du module et paroi de la niche. Le module ne tient plus seulement par le plateau.
 * Tenons : dans le plateau (z), dans les montants des rails (y), dans le dos (y, à gauche seulement : à droite, la fenêtre de la niche), dans le dessus et le dessous de la niche (z, à droite), et ceux du dos du module, qu'elles reçoivent (y).
 */
const TOP_TABS: Point[] = [[-135, -105], [-205, -170]]
const FRONT_TABS: Point[] = [[-110, -80], [-220, -190]]
const CHEEK_TAB: Point = [-190, -110]
const WALL_TAB: Point = [-280, -245]
const MODULE_TABS: Tab[] = [[-130, -90, T], [-250, -210, T]]
const railHoles = (start: number, length: number) => Array.from({ length: Math.round((length - 2 * RAIL.end) / RAIL.pitch) + 1 }, (_, i) => start + RAIL.end + i * RAIL.pitch)
export const LIFT_HOLES = railHoles(LIFT.rail.top - LIFT.rail.length, LIFT.rail.length)
export const FENCE_HOLES = railHoles(FENCE.rail.back, FENCE.rail.length)
/** Contact de la hauteur : son milieu (x, z). Ceux de la butée : (x, y), à droite. */
export const LIFT_SWITCH: Point = [-77, -56]
export const FENCE_SWITCH: Point = [250, FENCE.y]
/** Serrage du collier : hauteur (au milieu de sa deuxième couche) et profondeur du boulon. */
export const CLAMP = { y: COLLAR + 1.5 * T, z: 54, half: 24 } as const
/** Câble vers le mur, le seul qui sort : milieu de son encoche au bas du dos. Celui de l'affleureuse passe à côté, sur l'établi. */
/** Enrouleur rond, collé sur la face arrière, à droite vu de derrière : un noyau de deux disques, puis une joue plus large qui retient le câble. */
export const REEL = { x: -180, y: -190, core: 30, cheek: 72, deep: 2 * T } as const
/** Encoche sous le dos, par où la rallonge sort. */
export const EXIT = -200
export const CORD = { x: 112, radius: 4, length: 1800 } as const
/** Trous des deux serflex du câble 20 V, roulé derrière au même endroit, un de chaque côté, à la demande de l'utilisateur (x, y). En biais : à plat, celui de gauche tomberait dans la grande joue de droite. */
export const POWER_TILT = Math.PI / 6
export const POWER_TIES: Point[] = [11.5, 28.5, -11.5, -28.5].map((d) => [110 + d * Math.cos(POWER_TILT), -150 + d * Math.sin(POWER_TILT)])
/**
 * Surplus du câble de l'affleureuse, 1,80 m, mesuré par l'utilisateur : roulé à plat, en deux couches, devant la niche, à droite de la grande joue. `turns` : tours, moitié vers le centre, moitié en revenant ; `z` : milieu de chaque couche.
 * `ties` : trous de deux serflex (x, y), en haut et en bas du rouleau, penchés de `tilt` pour passer entre la multiprise et le câble 20 V, derrière.
 */
const SPOOL_AT = { x: 145, y: -150, tilt: (112 * Math.PI) / 180 } as const
export const SPOOL = {
  ...SPOOL_AT, turns: 3.75, z: [-219, -210.6], pitch: 8.4,
  ties: [1, -1].flatMap((k) => [59, 30].map((r): Point => [SPOOL_AT.x + r * Math.cos(SPOOL_AT.tilt), SPOOL_AT.y + k * r * Math.sin(SPOOL_AT.tilt)])),
} as const
/**
 * Blocage de la butée, à l'idée de l'utilisateur : une vis de chaque côté, dans la semelle, pousse sur le plateau ; desserrée, elle ne touche plus rien et les moteurs ne forcent pas.
 * Place (x, z), hauteur du pied une fois remonté, trous de l'écrou à griffes : sa collerette dans la couche du dessous, son fût dans celle du dessus.
 */
export const LOCK = { x: 262, z: -60, up: 2, flange: 10, barrel: 4 } as const
const locks = (r: number): [number, number, number][] => [-1, 1].map((k) => [k * LOCK.x, LOCK.z, r])
/**
 * Contacts du blocage, demandés par l'utilisateur pour que la carte sache si la butée est bloquée : un de chaque côté, à plat sur la semelle, la lame sous le bord de la molette, qui appuie dessus en descendant.
 * Milieu (x, z), et logement de ses écrous dans la couche du dessous (rayon).
 */
export const LOCK_SWITCH = { x: LOCK.x - 11, z: LOCK.z, nut: 3.7 } as const
const lockSwitches = (r: number): [number, number, number][] => [-1, 1].flatMap((k) => [-1, 1].map((s): [number, number, number] => [k * LOCK_SWITCH.x, LOCK_SWITCH.z + s * SWITCH.holes, r]))
/** Passage de leurs fils à travers les équerres et les côtés du carter, à la demande de l'utilisateur : rien derrière la butée qui puisse passer dessous. Place (z, y), rayon. Dans le carter, au fond, contre la semelle, loin de la fraise ; sans tube pour l'instant, à sa demande. */
export const LOCK_LANE = { z: -80, y: 26, radius: 2.5 } as const
/** Trou du plateau et du dessus de la niche pour les deux fils de ces contacts, devant la tablette des câbles, contre la grande joue de droite : le seul endroit où rien ne passe (x, z, rayon). */
export const LOCK_HOLE = [62, -301, 2] as const
/** Rainure d'une tête M6 à six pans, 10 mm sur plats et 11,6 sur angles : demi-largeur, et ce qu'il faut au-delà de l'axe au bout. Elle y coulisse sans tourner, à la demande de l'utilisateur. */
export const GROOVE = { half: 5.15, end: 6.5 } as const
/** Vis du protecteur (x, y). */
export const GUARD: Point = [56, 50]
/** Dessous de la plaque de métal collée sous le protecteur : juste au-dessus d'une planche de 18 mm. Ses deux fentes la laissent monter, ou descendre jusqu'à la table, à la demande de l'utilisateur. */
export const GUARD_LOW = 20
/** Tablette du protecteur, large comme la plaque de métal vendue (150 mm), qui en dépasse devant (`GAUGE.out`), coins carrés, à la demande de l'utilisateur : demi-largeur et profondeur, choix de l'utilisateur ; `GUARD.fence` de `moves.ts` en dépend. */
export const [GUARD_HALF, GUARD_DEEP] = [75, 60]
/** Vis de la cale de droite (x, hauteur), une seule, à sa demande ; la même à gauche. La cale descend jusqu'à la table, à sa demande. */
export const PRESSER: Point = [260, 50]
/**
 * Arrêt d'urgence, dans un logement devant à droite, sous une encoche du bandeau : son clapet reste en retrait du bord du plateau, mais bien en vue.
 * Milieu (x), hauteurs de ses deux vis, face de son support (z) et joue qui ferme le logement à gauche.
 */
export const STOP_AT = { x: 222, top: -88, bottom: -212, z: 117, cheek: 166, notch: -78 } as const
/**
 * Prise USB-C du téléphone, encastrée dans le plateau en face de lui, à la demande de l'utilisateur (x, z) : toujours derrière la butée, même reculée à fond.
 * Cotes de l'annonce : filetage de 21, collerette de 29, 31 de haut, écrou de 26 sur 6, qui serre 8 mm de bois au plus. D'où le creux `sink` sous la collerette,
 * et un trou `under` dans la couche du dessous et le dessus de la niche, pour l'écrou.
 */
export const PHONE_HOLE = { x: 114, z: -288, radius: 11, sink: { radius: 14.7, depth: Math.max(2, PLY - 8) }, under: 17 } as const
/** Couvercle de la niche : coins ronds, et un trou pour le tirer avec un doigt (x, y, rayon). Il tient en force, sans vis. */
const LID_CORNER = 15
export const LID_PULL = [0, -82, 12] as const
/** Plaque de zéro, sous le protecteur : sa seule vis, au milieu pour ne pas gêner les molettes, à la demande de l'utilisateur (x, z), vissée dans le métal par le dessus : ce qui dépasse est la prise de la pince noire. À la demande de l'utilisateur. */
export const ZERO = { x: 0, deep: 50 } as const
/** Trou du plateau pour le fil noir (x, z, rayon), derrière la butée même reculée à fond, à la demande de l'utilisateur : le fil pend sous la table, on le tire pour le pincer sur la plaque, puis il redescend tout seul. La pince, elle, ne passe pas. */
export const GROUND = [-150, -288, 1.6] as const
/**
 * Les deux clés de la pince, pendues dehors, sur le côté gauche, vers l'avant, à sa demande, sur deux tourillons de 6 mm. Milieux (z), hauteur, rayon ; `out` : ce qui dépasse du côté, moins que les bras de la butée.
 * `wrench` : lu sur sa photo avec une règle ; du trou au bout, du trou au haut, demi-largeur de la tête, épaisseur estimée.
 */
export const HANGERS = { z: [95, 130], y: -38, radius: 3, out: 15, wrench: { down: 111, up: 7, half: 14, thick: 3 } } as const
/** Support de la pince de zéro, sous le plateau, à gauche de la fraise, à sa demande : le fil bleu sort par son trou, la pince se range sur sa languette. `finger` : milieu (z), bout (y), épaisseur. */
export const REST = { x: -118, z: [70, 104], hole: [95, -32, 2.5], finger: [87, -124, 4] } as const
/** Passage des deux câbles 230 V sous la niche (x, z) : juste assez pour la fiche de la multiprise, 46 mm, à la demande de l'utilisateur. */
export const MAINS_HOLE = [130, -296, 180, -246] as const
/** Multiprise : milieu (x), haut, et hauteur de ses trois prises ; un collier passe à chaque creux. */
export const STRIP = { x: 171, top: -55, bottom: -238, outlets: [-84, -127, -170], radius: 29, depth: 38 } as const
export const STRIP_TIES: Point[] = [-105.5, -148.5].flatMap((y): Point[] => [[STRIP.x - 24, y], [STRIP.x + 24, y]])

/**
 * Câbles de la carte, à la demande de l'utilisateur : ils montent tous le long du mur de la niche, devant la tablette, le surplus se range en boucles sur une tablette au-dessus de la carte,
 * sans serflex, fermée par le couvercle, et rien ne passe devant elle. `top`, `radius`, `long` : haut, rayon et partie droite, au plus, des boucles ; `floor` : dessous de la tablette ;
 * `gate` : fente par où ils entrent, en bas du côté gauche de la niche (y, puis z) ; `front` : bord de la tablette, collée d'un mur à l'autre : l'ouverture, côté couvercle, va d'un bout à l'autre, à sa demande ;
 * `x` : bout des boucles ; `enter` : où les câbles y entrent (x) ;
 * `notches` : sept encoches dans ce bord, à sa demande, une par câble (x, demi-largeur), larges et écartées pour garder 3,8 mm de bois au moins entre deux, à sa demande ; `notch` : leur fond (z) ; `drop` : où ils redescendent (z) ;
 * `ties` : quatre trous de 5 mm dans le mur, de part et d'autre des câbles qui montent, deux en bas et deux sous la tablette, à sa demande, pour deux serflex (z, y) ; `holes` : six trous de 5 mm dans le fond, à sa demande, au cas où un serflex servirait (x, y).
 */
export const COIL = {
  x: -63, top: -56, radius: 28, long: 71, floor: -125, enter: -46, gate: [-245, -208, -320, -292], front: -296, notch: -288.7, drop: -293,
  notches: { 'contact 1': [-42, 2.8], 'contact -1': [-32.5, 2.8], 'contact 0': [-23, 2.8], 'zéro': [-13.5, 2.8], 'moteur 0': [-2.5, 4], 'moteur -1': [20, 4], 'moteur 1': [33.5, 4] },
  ties: [-200, -142].flatMap((y) => [-293, -321.5].map((z): Point => [z, y])),
  holes: [-45, 0, 45].flatMap((x) => [-66, -100].map((y): Point => [x, y])),
} as const
/** Dehors : deux morceaux. Dedans : trois, dont le milieu couvre le joint. */
const joints = (inner: number, middle = 0): Cut[] => (inner ? [['u', -92], ['u', 92]] : [['u', middle]])

/** Dessus du plateau : la plus grande plaque que la machine coupe, centrée en largeur, du bord avant à `back` ; un bout de chaque côté, deux derrière. */
const CENTRE = { x: 195, back: -110 } as const
/** Contour du plateau : coins arrondis à 15 mm, un choc ne les écrase pas. */
const CORNER = 15
const TOP: Point[] = ([[W, front], [-W, front], [-W, back], [W, back]] as Point[]).flatMap(([x, z], i) =>
  arc(CORNER, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2, 12).map(([u, v]): Point => [x - Math.sign(x) * CORNER + u, z - Math.sign(z) * CORNER + v]),
)
/** Tenons des cales des pieds, et leurs mortaises dans la couche de dedans. */
const footTab = (mid: number): Tab => [mid - FEET.tenon / 2, mid + FEET.tenon / 2, T]
const footSlot = (mid: number) => box(mid - FEET.tenon / 2, floor + FEET.up, mid + FEET.tenon / 2, floor + FEET.up + 2 * T)
const cheek = (right: boolean): Plate => {
  const x = right ? NICHE.wall : NICHE.left - T
  const [rear, step, foot, front] = [-345 + D, -170, -297, RAIL_FACE - T]
  return {
    label: `Grande joue, côté ${right ? '230 V' : 'carte'}`, part: 'module-hauteur', group: 'fixe', plane: 'zy', from: x, t: PLY,
    // au-dessus de la niche, et sous le bas du module, il reste le passage des câbles
    outline: [
      [rear, NICHE.low], ...(right ? tab([WALL_TAB[0], NICHE.low], [WALL_TAB[1], NICHE.low], [0, -T]) : []), [step, NICHE.low], [step, foot], [front, foot],
      ...[...FRONT_TABS].reverse().flatMap(([a, b]) => tab([front, a], [front, b], [T, 0])),
      [front, under], ...TOP_TABS.flatMap(([a, b]) => tab([b, under], [a, under], [0, T])), [NICHE.deep, under], [NICHE.deep, NICHE.high],
      ...(right ? tab([WALL_TAB[1], NICHE.high], [WALL_TAB[0], NICHE.high], [0, T]) : []), [rear, NICHE.high],
      // à droite, elle porte aussi le couvercle ; à gauche, un long tenon dans le dos
      ...(right ? tab([rear, NICHE.high - NICHE.lip], [rear, NICHE.low + NICHE.lip], [-T, 0]) : tab([rear, CHEEK_TAB[1]], [rear, CHEEK_TAB[0]], [-T, 0])),
    ],
    round: right ? [] : COIL.ties.map(([z, y]): [number, number, number] => [z, y, 2.5]),
    slots: [
      box(NICHE.back, BACK_TAB[0], NICHE.back + T, BACK_TAB[1]), ...(right ? MAINS_TABS.map(([a, b]) => box(NICHE.back, a, NICHE.back + T, b)) : []),
      ...MODULE_TABS.map(([a, b]) => box(-145 - T, a, -145, b)), box(-285, COIL.floor, -250, COIL.floor + T),
      // le câble 20 V traverse celle de droite, au plus court, à la demande de l'utilisateur ; ceux de la carte entrent par celle de gauche
      right ? box(-310, -216, -290, -196) : box(COIL.gate[2], COIL.gate[0], COIL.gate[3], COIL.gate[1]),
    ],
  }
}
const cheeks = [cheek(false), cheek(true)]
const fixed: Plate[] = [
  ...doubled({ label: 'Plateau', part: 'table', group: 'fixe', plane: 'xz' }, [], [
    { name: 'dessus', from: -TABLE.top, outline: TOP, round: [[0, 0, INSERT.seat], [PHONE_HOLE.x, PHONE_HOLE.z, PHONE_HOLE.radius], [...GROUND], [...LOCK_HOLE]], slots: [], cuts: [['v', CENTRE.back], ['u', -90, back, CENTRE.back], ['u', -CENTRE.x, CENTRE.back, front], ['u', CENTRE.x, CENTRE.back, front]] },
    {
      name: 'dessous', from: under, outline: TOP, cuts: [['u', 56], ['v', -66, -W, 56], ['v', 20, 56, W]],
      round: [[0, 0, INSERT.through], [PHONE_HOLE.x, PHONE_HOLE.z, PHONE_HOLE.under], [...GROUND], [...LOCK_HOLE]],
      slots: [
        ...[-CASE.side, CASE.side - T].flatMap((x) => SIDE_TABS.map(([a, b]) => box(x, a, x + T, b))),
        ...[-345, CASE.front - T].flatMap((z) => LONG_TABS.map(([a, b]) => box(a, z, b, z + T))),
        ...both([[35, 75, 0]]).map(([a, b]) => box(a, RAIL_FACE - T, b, RAIL_FACE)), ...both([[NICHE.wall, NICHE.wall + T, 0]]).flatMap(([a, b]) => TOP_TABS.map(([c, d]) => box(a, c, b, d))),
        box(REST.x, REST.z[0] + 4, REST.x + T, REST.z[1] - 4),
      ],
    },
  ]),
  { label: 'Anneau', part: 'anneau', group: 'fixe', plane: 'xz', from: -TABLE.top, t: PLY, outline: arc(INSERT.disc, 0, 2 * Math.PI, 80).slice(0, -1), round: [[0, 0, INSERT.hole]], slots: [] },
  ...doubled({ label: 'Dos', part: 'caisson', group: 'fixe', plane: 'xy' }, [...mirrored([[250, -180], [180, -35], [180, -300], [50, -35], [50, -300]]), [-150, -180]], [T, 0].map((k) => ({
    // la couche de dehors porte les tenons du plateau
    name: k ? 'dedans' : 'dehors', from: -345 + k, outline: comb(-INNER, floor, INNER, under, { top: k ? [] : LONG_TABS, left: BACK_TABS, right: BACK_TABS, bottom: [[EXIT - 12, EXIT + 12, -25]] }), cuts: joints(k, 20),
    // la fenêtre de la niche : plus petite dedans, le couvercle s'y appuie
    round: [], slots: [opening(k ? NICHE.lip : 0), ...(k ? [box(NICHE.left - T, CHEEK_TAB[0], NICHE.left, CHEEK_TAB[1]), ...[NICHE.high, NICHE.low - T].map((y) => box(SHELF_TAB[0], y, SHELF_TAB[1], y + T)), ...DOS_TABS.map(([x, y]) => box(x, y, x + T, y + 10)), footSlot(FEET.x), footSlot(-FEET.x)] : [])],
  }))),
  ...doubled({ label: 'Bandeau avant', part: 'caisson', group: 'fixe', plane: 'xy' }, [...mirrored([[250, -40], [72, -45], [72, -105], [20, -45], [20, -105]]), [150, -40], [150, -105], [-250, -105], [250, -66]], [0, T].map((k) => ({
    name: k ? 'dedans' : 'dehors', from: CASE.front - T - k, outline: comb(-INNER, -128, INNER, under, { top: k ? [] : LONG_TABS, left: [[-70, -30, D]], right: [[-70, -30, D]], bottom: [[STOP_AT.cheek + T, INNER, -128 - STOP_AT.notch]] }),
    round: [], slots: [], cuts: k ? [['u', -82], ['u', 82]] : joints(k),
  }))),
  ...doubled({ label: 'Traverse du bas', part: 'caisson', group: 'fixe', plane: 'xy' }, mirrored([[212, -330], [150, -330], [72, -330], [20, -330]]), [0, T].map((k) => ({
    name: k ? 'dedans' : 'dehors', from: CASE.front - T - k, outline: comb(-INNER, floor, INNER, -310, { left: [[-340, -320, D]], right: [[-340, -320, D]] }), round: [], slots: k ? [footSlot(FEET.x), footSlot(-FEET.x)] : [], cuts: joints(k),
  }))),
  { label: 'Dos du module', part: 'module-hauteur', group: 'fixe', plane: 'xy', from: -145 - T, t: PLY, outline: comb(NICHE.left, -297, NICHE.wall, under, { left: MODULE_TABS, right: MODULE_TABS, bottom: [[-46, 22, -297 - LIFT_WIRES.y + 18]] }), round: [[LIFT_WIRES.motor, LIFT_WIRES.y, 9], [LIFT_WIRES.contact, LIFT_WIRES.y, 7]], slots: [] },
  { label: 'Tablette du palier', part: 'module-hauteur', group: 'fixe', plane: 'xz', from: LIFT.bearing - T, t: PLY, outline: box(-32, -110, 32, -45), round: [[0, LIFT.z, 4.6], [-18, LIFT.z, M4], [18, LIFT.z, M4]], slots: [] },
  { label: 'Tablette du moteur', part: 'module-hauteur', group: 'fixe', plane: 'xz', from: LIFT.motor, t: PLY, outline: box(-32, -110, 32, -45), round: [[0, LIFT.z, 11.3], ...square(0, LIFT.z, 15.5, M3)], slots: [] },
  {
    label: 'Support du contact', part: 'module-hauteur', group: 'fixe', plane: 'xz', from: LIFT.home + LIFT.foot - SWITCH.high - T, t: PLY, outline: comb(-92, RAIL_FACE, -62, -38, { bottom: [[-88, -66, T]] }),
    round: [-1, 1].map((k) => [LIFT_SWITCH[0], LIFT_SWITCH[1] + k * SWITCH.holes, M3]), slots: [],
  },
  {
    label: 'Support de la pince de zéro', part: 'zero', group: 'fixe', plane: 'zy', from: REST.x, t: PLY, round: [[...REST.hole]], slots: [],
    outline: [
      [REST.z[0], under], [REST.z[0], -46], [78, -58], [78, -108], [REST.finger[0] - REST.finger[2] / 2, -108], [REST.finger[0] - REST.finger[2] / 2, REST.finger[1]], [REST.finger[0] + REST.finger[2] / 2, REST.finger[1]],
      [REST.finger[0] + REST.finger[2] / 2, -108], [96, -108], [96, -58], [REST.z[1], -46], [REST.z[1], under], [REST.z[1] - 4, under], [REST.z[1] - 4, under + T], [REST.z[0] + 4, under + T], [REST.z[0] + 4, under],
    ],
  },
  // niche de la carte et du 230 V
  // en deux : la grande joue de droite passe entre eux
  { label: 'Niche, fond, côté carte', part: 'boite', group: 'fixe', plane: 'xy', from: NICHE.back, t: PLY, outline: comb(NICHE.left, NICHE.low, NICHE.wall, NICHE.high, { left: [BACK_TAB], right: [BACK_TAB], top: [NICHE_TABS[0]], bottom: [NICHE_TABS[0]] }), round: [...[-41, 41].flatMap((x) => [-31, 31].map((y): [number, number, number] => [x, BOARD_AT.y + y, M3])), ...COIL.holes.map(([x, y]): [number, number, number] => [x, y, 2.5])], slots: [box(-40, COIL.floor, -10, COIL.floor + T), box(25, COIL.floor, 55, COIL.floor + T)] },
  { label: 'Niche, fond, côté 230 V', part: 'boite', group: 'fixe', plane: 'xy', from: NICHE.back, t: PLY, outline: comb(NICHE.wall + T, NICHE.low, NICHE.right, NICHE.high, { left: MAINS_TABS.map(([a, b]): Tab => [a, b, T]), right: [BACK_TAB], top: [NICHE_TABS[1]], bottom: [NICHE_TABS[1]] }), round: [...STRIP_TIES, ...SPOOL.ties, ...POWER_TIES].map(([x, y]): [number, number, number] => [x, y, 2.5]), slots: [] },
  ...[NICHE.high, NICHE.low - T].map((from, low): Plate => ({
    label: `Niche, ${low ? 'dessous' : 'dessus'}`, part: 'boite', group: 'fixe', plane: 'xz', from, t: PLY, outline: comb(NICHE.left - T, -345 + D, NICHE.right + T, NICHE.deep, { bottom: [SHELF_TAB] }), round: low ? [] : [[PHONE_HOLE.x, PHONE_HOLE.z, PHONE_HOLE.under], [...LOCK_HOLE]],
    // dessous : une fente pour les fils de la carte, contre le mur, une petite pour son alimentation, une grande pour les fiches 230 V
    slots: [...NICHE_TABS.map(([a, b]) => box(a, NICHE.back, b, NICHE.back + T)), box(NICHE.wall, WALL_TAB[0], NICHE.wall + T, WALL_TAB[1]), ...(low ? [box(...MAINS_HOLE)] : [])],
  })),
  { label: 'Niche, côté 230 V', part: 'boite', group: 'fixe', plane: 'zy', from: NICHE.right, t: PLY, outline: box(-345 + D, NICHE.low, NICHE.deep, NICHE.high), round: [], slots: [box(NICHE.back, BACK_TAB[0], NICHE.back + T, BACK_TAB[1])] },
  ...cheeks,
  {
    label: 'Niche, tablette des câbles', part: 'boite', group: 'fixe', plane: 'xz', from: COIL.floor, t: PLY, round: [], slots: [],
    outline: comb(NICHE.left, COIL.front, NICHE.wall, NICHE.back, { top: [[-40, -10, T], [25, 55, T]], left: [[-285, -250, T]], right: [[-285, -250, T]], bottom: Object.values(COIL.notches).map(([x, half]): Tab => [x - half, x + half, COIL.front - COIL.notch]).sort((a, b) => a[0] - b[0]) }),
  },
  { label: 'Niche, couvercle', part: 'boite', group: 'fixe', plane: 'xy', from: -345, t: PLY, outline: opening(0), round: [[...LID_PULL]], slots: [-24, -12, 0, 12, 24, 115, 127, 139].map((x) => box(x - 2.5, -225, x + 2.5, -155)) },
  { label: 'Joue de l’arrêt d’urgence', part: 'arret', group: 'fixe', plane: 'zy', from: STOP_AT.cheek, t: PLY, outline: [[STOP_AT.z, -225], [CASE.front, -225], [CASE.front, -128], [lip, -128], [lip, under], [STOP_AT.z, under]], round: [], slots: [] },
  { label: 'Support de l’arrêt d’urgence', part: 'arret', group: 'fixe', plane: 'xy', from: STOP_AT.z - T, t: PLY, outline: comb(STOP_AT.cheek, -225, INNER, under, { right: [[-140, -100, D]] }), round: [[STOP_AT.x, STOP_AT.top, M4], [STOP_AT.x, STOP_AT.bottom, M4]], slots: [] },
]
/** Cales des pieds, deux couches dans chaque coin du bas, un tenon dans le côté, un dans le dos ou la traverse : le pied les traverse, un écrou dessous, un dessus. */
const footBlocks: Plate[] = FEET.z.flatMap((z, back) => [0, T].map((up): Plate => ({
  label: `Cale de pied ${back ? 'arrière' : 'avant'} droite, ${up ? 'dessus' : 'dessous'}`, part: 'pieds', group: 'fixe', plane: 'xz', from: floor + FEET.up + up, t: PLY,
  outline: comb(FEET.x - FEET.block / 2, back ? -345 + D : z - FEET.block / 2, INNER, back ? z + FEET.block / 2 : lip, { right: [footTab(z)], [back ? 'bottom' : 'top']: [footTab(FEET.x)] }), round: [[FEET.x, z, 4.1]], slots: [],
})))

/** Fenêtre en escalier autour de l'axe des vis de la butée. */
const stepped = (steps: [number, number, number][]): Point[] => [...steps.flatMap(([a, b, h]): Point[] => [[a, FENCE.y - h], [b, FENCE.y - h]]), ...[...steps].reverse().flatMap(([a, b, h]): Point[] => [[b, FENCE.y + h], [a, FENCE.y + h]])]

const side: Plate[] = doubled({ label: 'Côté droit', part: 'caisson', group: 'fixe', plane: 'zy' }, [-305, -235, -205, -110, -80, 45, 75, 148].flatMap((z): Point[] => [[z, -38], [z, -230]]), [0, T].map((k) => ({
  name: k ? 'dedans' : 'dehors', from: CASE.side - T - k, cuts: k ? [['u', -220], ['u', 60]] : [['u', -95]],
  outline: comb(-345, floor, CASE.front, under, { top: k ? [] : SIDE_TABS, left: BACK_TABS.map(([a, b]) => [a, b, -D]), right: [[-70, -30, -D], [-340, -320, -D]], bottom: [[-245, 80, -40]] }),
  round: FENCE_HOLES.map((z) => [z, FENCE.rail.y, M3]),
  slots: [
    // d'arrière en avant : moteur, sa tablette, accouplement, tablette du palier et palier, course de l'écrou
    stepped([[-301, -276, 21.5], [-276, -276 + T, 26], [-276 + T, FENCE.bearing - T, 23], [FENCE.bearing - T, -211, 26], [-211, 4, 22]]),
    ...(k ? [...SIDE_HOOKS.map((z) => box(z, -212, z + T, -188)), ...FEET.z.map(footSlot)] : []),
  ],
})))
const bearingShelf: Plate = {
  label: 'Tablette du palier, droite', part: 'module-butee', group: 'fixe', plane: 'xy', from: FENCE.bearing - T, t: PLY, outline: box(236, -126, 300, -74),
  round: [[FENCE.x, FENCE.y, 4.6], [FENCE.x, FENCE.y - 18, M4], [FENCE.x, FENCE.y + 18, M4], ...[-1, 1].map((k): [number, number, number] => [FENCE_SWITCH[0], FENCE_SWITCH[1] + k * SWITCH.holes, M3])], slots: [],
}
const motorShelf: Plate = { label: 'Tablette du moteur, droite', part: 'module-butee', group: 'fixe', plane: 'xy', from: FENCE.motor, t: PLY, outline: box(262, -126, 311, -74), round: [[FENCE.x, FENCE.y, 11.3], ...square(FENCE.x, FENCE.y, 15.5, M3)], slots: [] }
/** Porte un rail de la hauteur. La vis, l'accouplement et le moteur passent entre les deux moitiés. */
const LIFT_FOOT = LIFT.rail.top - LIFT.rail.length - 4
const liftHalf: Plate = {
  label: 'Montant du rail, droite', part: 'module-hauteur', group: 'fixe', plane: 'xy', from: RAIL_FACE - T, t: PLY,
  outline: [[21.5, LIFT_FOOT], [100, LIFT_FOOT], [100, under], [75, under], [75, under + T], [35, under + T], [35, under], [26, under], [26, LIFT.bearing], [32, LIFT.bearing], [32, LIFT.bearing - T], [23, LIFT.bearing - T], [23, LIFT.motor + T], [32, LIFT.motor + T], [32, LIFT.motor], [21.5, LIFT.motor]],
  round: LIFT_HOLES.map((y) => [LIFT.rail.x, y, M3]),
  slots: FRONT_TABS.map(([a, b]) => box(NICHE.wall, a, NICHE.wall + T, b)),
}

/** Collier : quatre couches collées, ouvertes devant et serrées par un boulon. */
const collar = (tenon: boolean): Point[] => {
  const [r, R, e] = [COLLAR_HOLE.diameter / 2, 50, CLAMP.half]
  const [a0, a1] = [Math.asin(-4 / R), Math.asin(Math.sqrt(R * R - e * e) / R)]
  const s = COLLAR_HOLE.slit / 2
  const gap = Math.asin(s / r)
  return [
    [-80, FRONT], ...(tenon ? ([[-30, FRONT], [-30, BLOCK_FACE], [30, BLOCK_FACE], [30, FRONT]] as Point[]) : []), [80, FRONT], [80, -12],
    ...arc(R, a0, a1, 14), [e, 64], [s, 64],
    ...arc(r, Math.PI / 2 - gap, Math.PI / 2 + gap - 2 * Math.PI, 72), [-s, 64], [-e, 64],
    ...arc(R, Math.PI - a1, Math.PI - a0, 14), [-80, -12],
  ]
}
/** Les deux équerres traversent les quatre couches : elles les alignent, sans tourillon. */
const RIB = [-42, -18] as const
const ribSlots = both([[64, 64 + T, 0]]).map(([a, b]) => box(a, RIB[0], b, RIB[1]))
const carriage: Plate[] = [
  {
    label: 'Plaque du chariot', part: 'chariot', group: 'chariot', plane: 'xy', from: BLOCK_FACE, t: PLY, 
    // échancrée en bas : la plaque descend devant les deux tablettes de la vis
    outline: comb(-80, LIFT.foot, 80, COLLAR + 4 * T - 4, { bottom: [[-36, 36, -24]] }),
    round: [-50, 50].flatMap((x) => LIFT.blocks.flatMap((y) => square(x, y, BLOCK.holes, M3))),
    slots: [box(-18, NUT_FACE.lift - T, 18, NUT_FACE.lift), box(-30, COLLAR + T, 30, COLLAR + 2 * T), ...both([[64, 64 + T, 0]]).map(([a, b]) => box(a, -195, b, -165))],
  },
  { label: 'Porte-écrou', part: 'chariot', group: 'chariot', plane: 'xz', from: NUT_FACE.lift - T, t: PLY, outline: box(-18, -86, 18, FRONT), round: [[0, LIFT.z, NUT8.radius], [-NUT8.holes, LIFT.z, M3], [NUT8.holes, LIFT.z, M3]], slots: [] },
  ...[0, 1, 2, 3].map((n) => COLLAR + n * T).map((from, i): Plate => ({
    label: `Collier, couche ${4 - i}`, part: 'collier', group: 'chariot', plane: 'xz', from, t: PLY, outline: collar(i === 1),
    round: [], slots: ribSlots,
  })),
]
const rib: Plate = {
  label: 'Équerre du collier, droite', part: 'collier', group: 'chariot', plane: 'zy', from: 64, t: PLY, round: [], slots: [],
  outline: [[FRONT, -220], [-36, -220], [-12, -140], [-12, COLLAR], [RIB[1], COLLAR], [RIB[1], COLLAR + 4 * T], [RIB[0], COLLAR + 4 * T], [RIB[0], COLLAR], [FRONT, COLLAR], [FRONT, -165], [BLOCK_FACE, -165], [BLOCK_FACE, -195], [FRONT, -195]],
}

const { half, height } = FENCE.opening
/** Fente d'une planche debout qui commence à `x`, à droite (1) ou en miroir (-1). */
const ear = (k: number, x: number, v0: number, v1: number) => box(Math.min(k * x, k * (x + T)), v0, Math.max(k * x, k * (x + T)), v1)
/** Support du téléphone, collé contre la butée : bord avant ; dedans et dehors du cadre (x, et z avant et arrière). */
const TRAY_FRONT = -D
const RIM = 12
const HOLD = { x: PHONE.length / 2, front: TRAY_FRONT - RIM, back: TRAY_FRONT - RIM - PHONE.width } as const
const [TRAY_X, TRAY_BACK] = [HOLD.x + RIM, HOLD.back - RIM]
/** Haut de la butée. */
export const FENCE_TOP = 90
/** Milieu du téléphone (z), et bois sur lequel il repose : le dessus de son cadre arrive pile au haut de la butée, à la demande de l'utilisateur. */
export const PHONE_AT = { y: FENCE_TOP - T, z: (HOLD.front + HOLD.back) / 2 } as const
/** Cadre, en deux morceaux : derrière, côté boutons, il n'y a de bois qu'aux deux coins, à la demande de l'utilisateur ; ouvert à droite pour la prise. */
const [PLUG_BACK, PLUG_FRONT, KEYS] = [PHONE_AT.z - 20, PHONE_AT.z + 20, HOLD.x - 18]
const holder = (): Point[] => soften([
  [TRAY_X, PLUG_FRONT], [TRAY_X, TRAY_FRONT], [-TRAY_X, TRAY_FRONT], [-TRAY_X, TRAY_BACK], [-KEYS, TRAY_BACK], [-KEYS, HOLD.back], [-HOLD.x, HOLD.back],
  [-HOLD.x, HOLD.front], [HOLD.x, HOLD.front], [HOLD.x, PLUG_FRONT],
], [[-TRAY_X, TRAY_BACK, 8]])
const holderCorner = (): Point[] => soften([[KEYS, TRAY_BACK], [TRAY_X, TRAY_BACK], [TRAY_X, PLUG_BACK], [HOLD.x, PLUG_BACK], [HOLD.x, HOLD.back], [KEYS, HOLD.back]], [[TRAY_X, TRAY_BACK, 8]])
/** Bloc réglable en hauteur devant la butée : un montant vissé dans deux fentes, et une tablette au-dessus du bois. */
const hold = (name: string, part: string, [a, b]: Point, deep: number, screws: Point[], tabs: Point[], high = GUARD[1] + 8, low: number = GUARD_LOW, holes: [number, number, number][] = []): Plate[] => [
  { label: `${name}, montant`, part, group: 'butee', plane: 'xy', from: 0, t: PLY, outline: soften(comb(a, low + T, b, high, { bottom: tabs.map(([u, v]): Tab => [u, v, T]) }), [[a, high, 8], [b, high, 8]]), round: screws.map(([x, y]) => [x, y, 3.1]), slots: [] },
  { label: `${name}, tablette`, part, group: 'butee', plane: 'xz', from: low, t: PLY, outline: soften(comb(a, 0, b, deep, { bottom: tabs.map(([u, v]): Tab => [u, v, -T]) }), part === 'protecteur' ? [] : [[a, deep, 8], [b, deep, 8]]), round: holes, slots: [] },
]
/** Deux petits blocs vers les bouts de la butée, à sa demande : ils tiennent la planche à plat avant et après la fraise. */
const pressers = hold('Cale de côté droite', 'presseurs', [PRESSER[0] - 28, PRESSER[0] + 28], 40, [PRESSER], [[PRESSER[0] - 20, PRESSER[0] - 7], [PRESSER[0] + 7, PRESSER[0] + 20]], PRESSER[1] + 16)
const fence: Plate[] = [
  // devant lisse, à sa demande : goujons en haut seulement, et tenons dans la couche de derrière ; celle de devant couvre aussi le bout des bras
  // joints à 75 mm du milieu, et jamais face à face : à l'ouverture, là où ça plie le plus, les deux couches sont entières
  ...doubled({ label: 'Face de la butée', part: 'butee', group: 'butee', plane: 'xy' }, mirrored([[240, 75], [100, 75], [0, 78]]), [0, T].map((k) => ({
    name: k ? 'derrière' : 'devant', from: -T - k, round: [], cuts: [['u', k ? -75 : 75]],
    // fentes du protecteur et des cales de côté ouvertes en haut, à sa demande : ils s'enlèvent en les levant
    outline: comb(k ? -301 : -301 - T, 1, k ? 301 : 301 + T, FENCE_TOP, { ...(k ? { left: [[25, 65, T]], right: [[25, 65, T]] } : {}), top: both([GUARD, PRESSER].map(([x]): Tab => (k ? [x - GROOVE.half, x + GROOVE.half, 23.5 - FENCE_TOP] : [x - 3.1, x + 3.1, 26 - FENCE_TOP]))), bottom: [[-half, half, 1 - height], ...(k ? both([[130, 190, -T]]) : [])] }),
    slots: k ? [-1, 1].flatMap((m) => [ear(m, 32, 30, 60), ear(m, 200, 40, 65)]) : [],
  }))),
  ...doubled({ label: 'Semelle de la butée', part: 'butee', group: 'butee', plane: 'xz' }, mirrored([[280, -55], [240, -80], [240, -35], [160, -60], [100, -80], [100, -35], [60, -80], [60, -35], [0, -65]]), [0, T].map((k) => ({
    name: k ? 'dessus' : 'dessous', from: 1 + k, round: [...locks(k ? LOCK.barrel : LOCK.flange), ...lockSwitches(k ? M3 : LOCK_SWITCH.nut)], cuts: [['u', k ? -75 : 75]],
    outline: comb(-301, -95, 301, -D, { left: [[-75, -35, T]], right: [[-75, -35, T]], top: [[-half, half, D - 45], ...(k ? [] : both([[130, 190, T]]))], bottom: [[-20, 20, -T]] }),
    slots: [-1, 1].flatMap((m) => [ear(m, 32, -75, -50), ear(m, 200, -70, -40)]),
  }))),
  { label: 'Fond du carter', part: 'aspiration', group: 'butee', plane: 'xy', from: -95, t: PLY, outline: comb(-32, SOLE, 32, PHONE_AT.y - T, { bottom: [[-20, 20, D]] }), round: [[0, 43, 18]], slots: [] },
  { label: 'Dessus du carter', part: 'aspiration', group: 'butee', plane: 'xz', from: PHONE_AT.y - T, t: PLY, round: [], slots: [],
    // porte aussi le téléphone : plus large que le carter
    outline: soften([[-TRAY_X, TRAY_FRONT], [TRAY_X, TRAY_FRONT], [TRAY_X, TRAY_BACK], [-TRAY_X, TRAY_BACK]], [[TRAY_X, TRAY_BACK, 8], [-TRAY_X, TRAY_BACK, 8]]),
  },
  { label: 'Cadre du téléphone', part: 'telephone', group: 'butee', plane: 'xz', from: PHONE_AT.y, t: PLY, outline: holder(), round: [], slots: [] },
  { label: 'Cadre du téléphone, coin', part: 'telephone', group: 'butee', plane: 'xz', from: PHONE_AT.y, t: PLY, outline: holderCorner(), round: [], slots: [] },
  ...hold('Protecteur', 'protecteur', [-GUARD_HALF, GUARD_HALF], GUARD_DEEP, [[-GUARD[0], GUARD[1]], GUARD], [[-45, -20], [20, 45]], undefined, GUARD_LOW + GAUGE.plate, [[ZERO.x, ZERO.deep, 1.6]]),
  ...pressers,
  ...pressers.map((p) => flip(p, p.label.replace('droite', 'gauche'))),
]
const hood: Plate = { label: 'Côté du carter, droite', part: 'aspiration', group: 'butee', plane: 'zy', from: 32, t: PLY, outline: comb(-95, SOLE, -D, PHONE_AT.y - T, { bottom: [[-75, -50, D]], right: [[30, 60, T]] }), round: [[LOCK_LANE.z, LOCK_LANE.y, LOCK_LANE.radius]], slots: [] }
const brace: Plate = { label: 'Équerre de la butée, droite', part: 'butee', group: 'butee', plane: 'zy', from: 200, t: PLY, outline: soften([[-95, SOLE], [-70, SOLE], [-70, 1], [-40, 1], [-40, SOLE], [-D, SOLE], [-D, 40], [-T, 40], [-T, 65], [-D, 65], [-D, 85], [-32, 85], [-95, 32]], [[-32, 85, 8], [-95, 32, 8]]), round: [[LOCK_LANE.z, LOCK_LANE.y, LOCK_LANE.radius]], slots: [] }
const arm: Plate = {
  label: 'Bras droit', part: 'bras', group: 'butee', plane: 'zy', from: 301, t: PLY,
  outline: soften([[-120, -160], [0, -160], [0, 1], [-T, 1], [-T, 25], [-D, 25], [-D, 65], [-T, 65], [-T, 90], [-30, 90], [-100, 30], [-120, 0]], [[-120, -160, 8], [0, -160, 8], [-100, 30, 8], [-120, 0, 8]]),
  round: [...FENCE.blocks.flatMap((z) => square(z, FENCE.rail.y, BLOCK.holes, M3))],
  slots: [box(NUT_FACE.fence - T, -118, NUT_FACE.fence, -82), box(-75, 1, -35, SOLE)],
}
const nutTab: Plate = { label: 'Porte-écrou, droit', part: 'bras', group: 'butee', plane: 'xy', from: NUT_FACE.fence - T, t: PLY, outline: soften(box(240, -118, 301 + T, -82), [[240, -118, 6], [240, -82, 6]]), round: [[FENCE.x, FENCE.y, NUT8.radius], [FENCE.x, FENCE.y - NUT8.holes, M3], [FENCE.x, FENCE.y + NUT8.holes, M3]], slots: [] }

/** Râtelier des fraises, à droite : une tablette percée sur deux pieds, qui coiffent la traverse du bas. */
const shelf: Plate = {
  label: 'Râtelier, tablette droite', part: 'ratelier', group: 'fixe', plane: 'xz', from: RACK.top - T, t: PLY, outline: box(RACK.x[0], RACK.z[0], RACK.x[1], RACK.z[1]),
  round: CUTTERS.filter((c) => c.x > 0).map(({ x, z }) => [x, z, RACK.hole]), slots: RACK.legs.map((x) => box(x, lip, x + T, CASE.front)),
}
const legs = RACK.legs.map((from, i): Plate => ({
  label: `Râtelier, pied droit ${i + 1}`, part: 'ratelier', group: 'fixe', plane: 'zy', from, t: PLY, round: [], slots: [],
  outline: [[lip - 12, -340], [lip, -340], [lip, RACK.bottom], [CASE.front, RACK.bottom], [CASE.front, -340], [CASE.front + 12, -340], [CASE.front + 12, RACK.top - T], [CASE.front, RACK.top - T], [CASE.front, RACK.top], [lip, RACK.top], [lip, RACK.top - T], [lip - 12, RACK.top - T]],
}))

/**
 * Crochets à câbles, en bois, tenons collés dans la couche de dedans. Ouverts là où la fiche est trop grosse pour passer (230 V) ; fermés, en anneau, là où elle passe : rien n'en sort tout seul.
 */
const wall = INNER
/** Deux J l'un sous l'autre, sur le côté droit : en haut la prise de l'arrêt d'urgence, en bas le câble du mur. `join` : berceau de la grosse prise. */
const sideHook = (z: number, join: boolean): Plate => ({
  label: join ? 'Crochet ouvert, berceau de la prise' : `Crochet ouvert, côté droit, ${z > 0 ? 'avant' : 'milieu'}`, part: 'crochets', group: 'fixe', plane: 'xy', from: z, t: PLY, round: [], slots: [],
  outline: [
    [wall, -271], [wall, -212], [wall + T, -212], [wall + T, -188], [wall, -188], ...(join ? [] : [[wall, -185] as Point]),
    ...(join ? ([[wall, -186], [wall - 1.5, -186], [wall - 1.5, -238.2], [220, -238.2], [220, -222], [213, -222], [213, -246], [258, -246]] as Point[]) : ([[258, -185], [258, -215], [244, -215], [244, -203], [237, -203], [237, -222], [258, -222]] as Point[])),
    [258, -264], [244, -264], [244, -254], [237, -254], [237, -271],
  ],
})
const reel: Plate[] = [0, 1, 2].map((i) => ({
  label: i < 2 ? `Enrouleur, noyau, ${i ? 'milieu' : 'contre le dos'}` : 'Enrouleur, joue', part: 'enrouleur', group: 'fixe', plane: 'xy', from: -345 - (i + 1) * T, t: T,
  outline: arc(i < 2 ? REEL.core : REEL.cheek, 0, 2 * Math.PI, 96).slice(0, -1).map(([u, v]): Point => [REEL.x + u, REEL.y + v]), round: [[REEL.x, REEL.y, DOWEL.radius]], slots: [],
}))
// un seul goujon, au centre des trois disques ; il s'arrête au dos, sans le percer
DOWELS.push({ part: 'enrouleur', group: 'fixe', plane: 'xy', from: -345 - 3 * T, u: REEL.x, v: REEL.y, length: 3 * T })
/** Bout de leurs tenons : contre la couche de dehors du dos. */
const HOOK = -345 + T
const hooks: Plate[] = [
  ...SIDE_HOOKS.map((z, i) => sideHook(z, i === 2)),
  // sur le dos : le câble du mur, celui de la multiprise, et son rouleau
  { label: 'Crochet ouvert, dos, haut', part: 'crochets', group: 'fixe', plane: 'zy', from: 190, t: PLY, outline: [[HOOK, -292], [-304, -292], [-304, -272], [-311, -272], [-311, -282], [HOOK, -282]], round: [], slots: [] },
  { label: 'Crochet ouvert, dos, bas', part: 'crochets', group: 'fixe', plane: 'zy', from: 190, t: PLY, outline: [[HOOK, -323], [-298, -323], [-298, -304], [-305, -304], [-305, -313], [HOOK, -313]], round: [], slots: [] },
  // dans le caisson : la prise de la rallonge est posée dessus
  ...[-108, -160].map((x, i): Plate => ({ label: `Crochet ouvert, prise de la rallonge, ${i ? 'droite' : 'gauche'}`, part: 'crochets', group: 'fixe', plane: 'zy', from: x, t: PLY, outline: [[HOOK, -340], [-255, -340], [-255, -308], [-265, -308], [-265, -330], [HOOK, -330]], round: [], slots: [] })),
  { label: 'Crochet ouvert, rouleau', part: 'crochets', group: 'fixe', plane: 'zy', from: -5, t: PLY, outline: [[HOOK, -307], [-291, -307], [-291, -289], [-298, -289], [-298, -297], [HOOK, -297]], round: [], slots: [] },
]

/**
 * Petits U qui tiennent les câbles de la carte contre les parois, à la demande de l'utilisateur : bois de 3 mm, une seule taille pour tous, collés sur leurs deux pattes, les fils dans le creux.
 * Il les coupe à part : ils ne sont ni dans `PLATES`, ni dans les plans de découpe. `wide` et `deep` : le creux ; `mid` : du mur au milieu du câble.
 */
export const CLIP = { t: 3, long: 44, high: 11, wide: 24, deep: 6.5, mid: 3.2 } as const
/** Parois, puis de quel côté est le vide : niche (x), fond (z), dessous du plateau (y). */
export const WALLS = { niche: [NICHE.left - T, -1], back: [-345 + D, 1], top: [-D, -1] } as const
type Wall = keyof typeof WALLS
const near = (w: Wall) => WALLS[w][0] + WALLS[w][1] * CLIP.mid
/**
 * Chemins le long des parois. Zéro : `low`, sa hauteur sur le fond ; `blue`, où le bleu monte, à côté du noir (x), puis avance sous le plateau (`top`), à la demande de l'utilisateur. Butée, à gauche : hauteurs sur le fond. Butée, à droite : posés sur le dessus de la niche (y, z), à la demande de l'utilisateur,
 * sans U, qu'il ne pourrait pas y coller, puis dans la descente commune. `down` : place de chacun dans cette descente (x) ; `gate` : sa hauteur en entrant dans la niche. Le plus à droite entre le plus haut : rien ne se croise.
 */
export const RUNS = {
  niche: near('niche'), back: near('back'), low: -204, blue: -176, top: near('top'),
  left: { motor: -57, contact: -84 }, over: { y: NICHE.high + T + 3.6, motor: -316, contact: -309 },
  down: { 'moteur 1': -95, 'contact 1': -99.4, 'moteur -1': -103.8, 'contact -1': -108.2, 'zéro': -111.4 },
  gate: { 'moteur 1': -217, 'contact 1': -221.4, 'moteur -1': -225.8, 'contact -1': -230.2, 'zéro': -233.5, 'contact 0': -236.8, 'moteur 0': -241.2 },
} as const
type Wire = keyof typeof RUNS.gate | 'bleu' | 'noir'
interface Clip { plate: Plate; wall: Wall; run: 'x' | 'y' | 'z'; /** Le long du câble, puis en travers. */ at: readonly [number, number]; holds: Wire[] }
const clipOn = (onto: Wall, run: Clip['run'], at: readonly [number, number], holds: Wire[]): Clip => {
  const [half, gap] = [CLIP.long / 2, CLIP.wide / 2]
  const [face, k] = WALLS[onto]
  const staple = [[0, -half], [CLIP.high, -half], [CLIP.high, half], [0, half], [0, gap], [CLIP.deep, gap], [CLIP.deep, -gap], [0, -gap]]
  // la paroi d'abord, sauf là où le plan de la planche commence par l'autre axe
  const swap = onto === 'top' || (onto === 'back' && run === 'y')
  const outline = staple.map(([d, v]): Point => swap ? [at[1] + v, face + k * d] : [face + k * d, at[1] + v])
  const plane = run === 'x' ? 'zy' : run === 'y' ? 'xz' : 'xy'
  return { wall: onto, run, at, holds, plate: { label: 'Petit U', part: 'crochets', group: 'fixe', plane, from: at[0] - CLIP.t / 2, t: CLIP.t, round: [], slots: [], outline } }
}
const RIGHT: Wire[] = ['moteur 1', 'contact 1']
/** Toujours un juste avant et un juste après un angle, à sa demande : les fils suivent les bords sans couper. */
export const HELD: Clip[] = [
  ...[-155, -70].map((y) => clipOn('back', 'y', [y, -168], ['bleu', 'noir'])), clipOn('back', 'y', [-38, RUNS.blue], ['bleu']),
  ...[-303, -205, -110, -15, 70].map((z) => clipOn('top', 'z', [z, RUNS.blue], ['bleu'])), clipOn('top', 'x', [-156, REST.hole[0]], ['bleu']),
  clipOn('back', 'x', [-130, RUNS.low], ['bleu', 'noir']),
  clipOn('back', 'y', [-78.5, -243], ['moteur -1']), ...[-205, -135].map((x) => clipOn('back', 'x', [x, RUNS.left.motor], ['moteur -1'])),
  ...[-194, -142].map((x) => clipOn('back', 'x', [x, RUNS.left.contact], ['contact -1'])),
  clipOn('back', 'y', [-68, 243], ['moteur 1']),
  clipOn('back', 'y', [-64, -103], [...RIGHT, 'moteur -1']), ...[-122, -182].map((y) => clipOn('back', 'y', [y, -103], [...RIGHT, 'moteur -1', 'contact -1'])),
  clipOn('niche', 'z', [-255, -238], ['contact 0', 'moteur 0']),
]
export const CLIPS: Plate[] = HELD.map((c) => c.plate)

/** Pièces qui vont par deux, de chaque côté. */
const pairs: [Plate, string][] = [...side.map((p): [Plate, string] => [p, p.label.replace('droit', 'gauche')]), [liftHalf, 'Montant du rail, gauche'], [bearingShelf, 'Tablette du palier, gauche'], [motorShelf, 'Tablette du moteur, gauche'], ...footBlocks.map((p): [Plate, string] => [p, p.label.replace('droite', 'gauche')]), [rib, 'Équerre du collier, gauche'], [hood, 'Côté du carter, gauche'], [brace, 'Équerre de la butée, gauche'], [arm, 'Bras gauche'], [nutTab, 'Porte-écrou, gauche'], [shelf, 'Râtelier, tablette gauche'], ...legs.map((p, i): [Plate, string] => [p, `Râtelier, pied gauche ${i + 1}`])]
DOWELS.push(...DOWELS.filter((d) => d.plane === 'zy').map((d) => ({ ...d, from: -d.from - D })))
export const PLATES: Plate[] = [...fixed, ...reel, ...hooks, ...carriage, ...fence, ...pairs.flatMap(([p, left]) => {
  const other = flip(p, left)
  // à droite seulement : le tenon du support de l'arrêt d'urgence
  if (side.includes(p)) {
    const us = p.outline.map((q) => q[0])
    const holds = (z: number) => Math.min(...us) < z && Math.max(...us) > z
    if (holds(STOP_AT.z)) p.slots.push(box(STOP_AT.z - T, -140, STOP_AT.z, -100))
    // à gauche seulement : les tourillons des clés, et pas de crochets, donc pas leurs fentes
    other.slots = other.slots.filter((s) => !s.some(([, v]) => v === -212))
    for (const z of HANGERS.z) if (holds(z)) other.round.push([z, HANGERS.y, HANGERS.radius])
  }
  // le support du contact de la hauteur entre dans le montant de gauche
  if (p === liftHalf) other.slots.push(box(-88, LIFT.home + LIFT.foot - SWITCH.high - T, -66, LIFT.home + LIFT.foot - SWITCH.high))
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
for (const p of PLATES) if (p.label.startsWith('Plateau, dessus') && inside(p.outline, PHONE_HOLE.x, PHONE_HOLE.z)) p.sunk = [PHONE_HOLE.x, PHONE_HOLE.z, PHONE_HOLE.sink.radius, PHONE_HOLE.sink.depth]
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
