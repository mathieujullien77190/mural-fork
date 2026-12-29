/** Tuyaux souples des copeaux, demande de l'utilisateur : un sur la scie, un sur l'affleureuse. Leurs bouts libres arrivent devant, au-dessus de l'aspirateur, qui se branche sur l'un ou sur l'autre. Mêmes axes que `layout.ts`. */
import { lengthOf, rounded } from '#lib/hardware'
import { BATTEN, PANEL, START, TALL, THIN, VACUUM, type Layout, type P3 } from './layout.ts'
import { ROUTER, SAW } from './machines.ts'
import type { Screw } from './screws.ts'

/** `radius` : dehors, tuyau de 35 mm dedans, supposé ; `bend` : son rayon dans les virages, `tight` : derrière l'affleureuse et les sorties, où la place manque ; `pipe` : flexible de l'aspirateur. */
export const HOSE = { radius: 21, bend: 50, tight: 38, pipe: 19 }
/** Trous dans le fond, pile au diamètre du tuyau, à la demande de l'utilisateur. Celui de l'affleureuse passe tout droit derrière son carter, au-dessus de l'encoche du bas. */
export const HOLE = { y: 43, radius: 21.5 }
/** Adaptateurs dans le fond où se branche un tuyau à main, à sa demande : tout à gauche, derrière la perceuse, et à droite de l'affleureuse. */
export const PORTS = { left: { x: -2925, y: 110 }, drill: { x: -1500, y: 110 }, right: { x: 1798, y: 110 } }
/**
 * Bride d'une sortie, celle de la liste d'achats (Eva Auto ZP90453), cotes de sa fiche : plaque carrée de `side`, coins arrondis d'après sa photo, trou de `bore`, quatre vis à `screw` du milieu, estimé sur la photo. À la demande de l'utilisateur,
 * elle est un peu enfoncée : vissée sur une planchette (`backers`), derrière le fond, elle-même vissée au fond ; il est découpé tout autour, à `play` près. `tube` : ce qu'on garde de son tube de 30, scié : entier, il empêcherait le tuyau de
 * tourner avant le mur.
 */
export const FLANGE = { side: 65, thick: 4, corner: 5, bore: 15.5, screw: 25, hole: 2.25, play: 0.5, tube: 15 }
/** Planchette derrière chaque sortie : `half`, moitié de sa largeur et de sa hauteur, étroite à cause de V6 ; ses vis, par-derrière dans le fond, au-dessus et en dessous de la découpe. */
export const BACKER = { half: [45, 70], screws: [[-30, -52], [30, -52], [-30, 52], [30, 52]], long: 25 } as const
export const backers = () => Object.values(PORTS).map(({ x, y }) => {
  const back = -START.depth - PANEL
  return { what: 'Planchette d’une sortie de tuyau', x, y, from: [x - BACKER.half[0], y - BACKER.half[1], back - PANEL] as P3, to: [x + BACKER.half[0], y + BACKER.half[1], back] as P3 }
})
export const holesOf = (l: Layout): { x: number; y: number }[] => [{ x: l.bays[1].x, y: HOLE.y }, ...Object.values(PORTS)]
/** Tuyau à main, pour nettoyer l'établi : un seul, qui va sur l'une ou l'autre prise. Longueur à acheter. */
export const HAND = 2500
export const DUCTS = ['saw', 'router', 'left', 'drill', 'right'] as const
export type Duct = (typeof DUCTS)[number]
export type Port = keyof typeof PORTS
export const isPort = (id: Duct): id is Port => id in PORTS
/** Sortie du carter de l'affleureuse, lue sur sa 3D : hauteur, et derrière la face de la butée. */
const HOOD = { y: HOLE.y, back: 95 }
/** Haut de la sortie de sciure de la scie, tête levée, lu sur sa 3D : estimé. */
const SPOUT: P3 = [-62, 330, -120]
/** Sortie de la dégauchisseuse, à gauche, au-dessus du bois qui sort : 102 mm dehors et 64 dedans, dit sa notice ; sa place est estimée sur photo. `cone` : longueur de la réduction jusqu'au tuyau. */
export const PLANER_PORT = { at: [-205, 238, -400] as P3, inside: 32, cone: 30 }
/** Hauteur sous les tables, entre les poutres et le dessus de l'aspirateur, et bout des tuyaux devant. */
const [LANE, FRONT] = [-207, -131]
/** Les quatre bouts, de gauche à droite, depuis le milieu de l'aspirateur : scie, prise de gauche, prise de droite, affleureuse. */
const SPREAD = [-135, -50, 35, 120]
/** Ce que chacun aspire, écrit au-dessus de son trou, au marqueur, à la demande de l'utilisateur. */
const NAMES = [['SCIE', 'DÉGAU'], ['GAUCHE', 'PERCEUSE'], ['DROITE'], ['AFFLEU-', 'REUSE']]
/**
 * Planche percée qui tient les quatre bouts, à la demande de l'utilisateur : contreplaqué, vissé contre le dos de la poutre de niveau, au-dessus de l'aspirateur, entre les deux poutres hautes de côté : les bouts passent sous la poutre, et le flexible de l'aspirateur ne dépasse pas des tables, à sa demande. Les noms sont écrits sur la poutre.
 * `long`, `high` : sa taille ; `hole` : rayon des trous, juste celui du tuyau ; vis de 5 × 50.
 */
export const HOLDER = { long: 350, high: 148, hole: HOLE.radius, screw: 50 }
export const holder = (l: Layout) => {
  const beam = l.pieces.find((p) => p.name === 'Poutre de niveau' && p.from[0] < l.vacuum && p.to[0] > l.vacuum && p.to[2] > -200)!
  const top = beam.to[1]
  const from: P3 = [l.vacuum - HOLDER.long / 2, top - HOLDER.high, beam.from[2] - PANEL]
  const to: P3 = [l.vacuum + HOLDER.long / 2, top, beam.from[2]]
  const screws = [-150, -50, 50, 150].map((d, i): Screw => ({ at: [l.vacuum + d, top - (i % 2 ? 26 : 14), from[2]], axis: 2, dir: 1, long: HOLDER.screw }))
  return { what: 'Planche des tuyaux', from, to, holes: SPREAD.map((d, i) => ({ x: l.vacuum + d, y: LANE, name: NAMES[i] })), screws, beam }
}
/**
 * La même, plus loin derrière, à la demande de l'utilisateur : les tuyaux partent droit de l'une à l'autre, et ne descendent qu'après. Vissée au dos d'une lambourde sur chant (`beam`), posée en travers sur les deux poutres hautes de côté
 * et vissée dedans (`pins`). `z` : devant de la lambourde.
 */
export const REAR = { z: -406 }
export const rearHolder = (l: Layout) => {
  const front = holder(l)
  const sides = l.pieces.filter((p) => p.name === 'Poutre haute de côté' && p.to[0] > front.from[0] - 70 && p.from[0] < front.to[0] + 70)
  const [a, b] = [Math.min(...sides.map((p) => p.from[0])), Math.max(...sides.map((p) => p.to[0]))]
  const top = sides[0].to[1]
  const beam = { what: 'Traverse de la planche des tuyaux', from: [a, top, REAR.z - BATTEN.thin] as P3, to: [b, top + BATTEN.tall, REAR.z] as P3 }
  const back = beam.from[2]
  const high = beam.to[1]
  return {
    ...front, what: 'Planche des tuyaux, derrière', beam, sides,
    from: [front.from[0], high - HOLDER.high, back - PANEL] as P3, to: [front.to[0], high, back] as P3,
    screws: [-150, -50, 50, 150].map((d, i): Screw => ({ at: [l.vacuum + d, high - (i % 2 ? 26 : 14), back - PANEL], axis: 2, dir: 1, long: 40 })),
    pins: [a + THIN / 2, b - THIN / 2].map((x): Screw => ({ at: [x, high, REAR.z - BATTEN.thin / 2], axis: 1, dir: -1, long: BATTEN.long })),
  }
}
export interface Hose { label: string; way: P3[]; long: number; end: P3 }
/** `aligned` : la butée de l'affleureuse, 0 reculée à fond, 1 alignée avec le guide de la scie ; `planer` : la dégauchisseuse est au centre, et prend le tuyau de la scie, à la demande de l'utilisateur. */
export const hoses = (l: Layout, aligned = 0, planer = false): Record<Duct, Hose> => {
  const make = (label: string, way: P3[], bend = HOSE.bend): Hose => {
    const round = rounded(way, bend, 8) as P3[]
    return { label, way: round, long: lengthOf(round), end: way[way.length - 1] }
  }
  const out = ROUTER.shift - (ROUTER.fence + (ROUTER.aligned - ROUTER.fence) * aligned) - HOOD.back
  const x = l.bays[1].x
  const face = -l.settings.depth
  /** Derrière le fond et l'affleureuse, juste devant le mur. */
  const rear = l.rows.derrière + 12
  /** Sous les coulisses ; avant elles, il passe au-dessus de la butée des bacs. */
  const deep = -606
  /** Les quatre bouts, devant, de gauche à droite. */
  const [toSaw, toLeft, toRight, toRouter] = SPREAD.map((d) => l.vacuum + d)
  /** Au sol, devant les pieds ; et juste derrière l'aspirateur, devant le câble de la poutre basse. */
  const ground = (x: number) => l.ground(x) + HOSE.radius + 4
  const [feet, behind] = [l.rows.derrière + TALL + 22, -510]
  const port = ({ x, y }: { x: number; y: number }, to: number): P3[] => {
    const k = Math.sign(to - x)
    return [[x, y, face - PANEL], [x, y, rear], [x, ground(x), rear], [x + k * 60, ground(x + k * 60), feet], [to - k * 80, ground(to - k * 80), feet], [to, ground(to), behind], [to, LANE, behind], [to, LANE, FRONT]]
  }
  const left = make('Prise de gauche', port(PORTS.left, toLeft), HOSE.tight)
  const joint = PORTS.drill.x + 90
  const under = -540
  /** Sous la coulisse du centre et ses tiges. */
  const low = -440
  const inner = l.rows.derrière + TALL
  /** Bord droit de la place du centre, et bord gauche de celle de l'affleureuse. */
  const [edge, near] = [l.bays[0].wide / 2, x - l.bays[1].wide / 2]
  /** De la sortie de la dégauchisseuse, par-dessus la multiprise de V8, jusque derrière elle. */
  const { at } = PLANER_PORT
  const around: P3[] = [[at[0] - PLANER_PORT.cone, at[1], at[2]], [-275, at[1], at[2]], [-275, 300, -520], [-275, 300, inner], [-126, 300, inner]]
  // entre la dégauchisseuse et son câble
  const down = planer ? -126 : -138
  return {
    // sous le câble de la scie, derrière son bras et son cadre, devant V10, sous les poutres hautes de côté, puis jusque devant
    saw: make(planer ? 'Tuyau de la dégauchisseuse' : 'Tuyau de la scie', [
      ...(planer ? around : [[SPOUT[0], SPOUT[1], SPOUT[2] + SAW.fence], [SPOUT[0] - 24, SPOUT[1] - 25, SPOUT[2] + SAW.fence - 40], [-138, 270, -590]] as P3[]), [down, 150, inner], [down, -262, inner], [down, -335, inner - 24], [down, low, inner - 24],
      [edge - 110, low, inner - 24], [edge - 60, low, inner], [edge - 8, low, inner + 27], [edge + 95, low, under], [toSaw, low, under], [toSaw, LANE, under], [toSaw, LANE, FRONT],
    ], planer ? HOSE.tight : HOSE.bend),
    router: make('Tuyau de l’affleureuse', [
      [x, HOOD.y, out], [x, HOLE.y, face + 6], [x, HOLE.y, rear], [x, deep + 90, rear], [near + 84, deep + 90, rear], [near + 84, deep, rear], [near + 28, deep, l.rows.derrière + TALL + 30], [near - 50, deep, l.rows.derrière + TALL + 30],
      [toRouter, deep, under], [toRouter, LANE, under], [toRouter, LANE, FRONT],
    ], HOSE.tight),
    // du fond jusqu'au sol, puis sous l'établi, devant les pieds, et derrière l'aspirateur : entre les tiroirs, les bacs et les poteaux, il n'y a pas la place
    left,
    // celle de la perceuse rejoint ce tuyau au sol, par un raccord en Y : l'aspirateur se branche au même bout
    drill: { ...make('Prise de la perceuse', [...port(PORTS.drill, toLeft).slice(0, 3), [joint, ground(joint), feet]], HOSE.tight), end: left.end },
    right: make('Prise de droite', port(PORTS.right, toRight), HOSE.tight),
  }
}
/** Embout du tuyau à main, demande de l'utilisateur : un suceur long et fin, pour les coins. `long` : sa longueur ; `mouth` : sa fente, largeur et hauteur ; `sleeve` : le bout rond où entre le tuyau. Tailles supposées. */
export const NOZZLE = { long: 200, mouth: [32, 12], sleeve: 45 }
/** Tuyau à main, de son adaptateur à son embout, tenu en biais au-dessus de la table, comme dans la main. */
export const handOf = (l: Layout, side: Port): P3[] => {
  const { x, y } = PORTS[side]
  const [face, lie] = [-l.settings.depth, HOSE.pipe + 1]
  const k = side === 'drill' ? -1 : 1
  const at = (d: number, up: number, z: number): P3 => [x + k * d, up, z]
  return rounded([at(0, y, face - PANEL + FLANGE.thick), at(0, y, -470), at(20, lie, -350), at(60, lie, -120), at(180, lie, -110), at(240, lie + 130, -110), at(330, 209, -110), at(390, 149, -110)], 70, 8) as P3[]
}
/** L'embout, du tuyau à sa fente, dans le prolongement. */
export const nozzleOf = (l: Layout, side: Port): { from: P3; to: P3 } => {
  const way = handOf(l, side)
  const [a, from] = way.slice(-2)
  const d = Math.hypot(...from.map((v, i) => v - a[i]))
  return { from, to: from.map((v, i) => v + ((v - a[i]) / d) * NOZZLE.long) as P3 }
}
/** Bout du flexible de l'aspirateur, de la cuve au tuyau choisi : il monte devant lui, sans dépasser du bord des tables. Virages supposés, à peu près le plus serré qu'il accepte. */
export const hookUp = (l: Layout, to: Hose): P3[] => {
  const [x, y, z] = to.end
  const port: P3 = [l.vacuum, l.ground(l.vacuum) + 350, -VACUUM.front - VACUUM.depth / 2 + 162]
  return rounded([port, [port[0], port[1], -HOSE.pipe - 1], [x, y, -HOSE.pipe - 1], [x, y, z]] as P3[], 60, 8) as P3[]
}
