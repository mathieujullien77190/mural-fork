/** Tuyaux souples des copeaux, demande de l'utilisateur : un sur la scie, un sur l'affleureuse. Leurs bouts libres arrivent devant, au-dessus de l'aspirateur ; la caisse à copeaux (`separator.ts`) se branche sur l'un ou sur l'autre. Mêmes axes que `layout.ts`. */
import { lengthOf, rounded } from '#lib/hardware'
import { PASS, TRAYS } from './boxes.ts'
import { BACK, BATTEN, PANEL, SEPARATOR, START, TALL, THIN, type Layout, type P3 } from './layout.ts'
import { ROUTER, SAW } from './machines.ts'
import type { Screw } from './screws.ts'

/** `radius` : dehors, tuyau de 35 mm dedans, supposé ; `bend` : son rayon dans les virages, `tight` : derrière l'affleureuse et les sorties, où la place manque ; `pipe` : flexible de l'aspirateur. */
export const HOSE = { radius: 21, bend: 50, tight: 38, pipe: 20 }
/** Trous dans le fond, pile au diamètre du tuyau, à la demande de l'utilisateur. Celui de l'affleureuse passe tout droit derrière son carter, au-dessus de l'encoche du bas. */
export const HOLE = { y: 43, radius: 21.5 }
/** Arrivées où se branche un tuyau à main, à la demande de l'utilisateur : une à gauche, à droite du laser, au-dessus du tuyau à main enroulé, une à droite, sous la table du bout. Devant, sous la poutre de niveau, face à lui : aucun trou dans le fond, sauf celui de l'affleureuse. `y` : juste sous la poutre, au-dessus de la raboteuse rangée. `front` : du bord des tables à leur bout. */
export const PORTS = { left: { x: -2330, y: -194 }, right: { x: 1820, y: -194 } }
export const PORT_FRONT = 67
/** Manchon rigide de chaque arrivée, à la demande de l'utilisateur : un bout de tube PVC de 50, collé dans la planchette et juste sous la poutre, qui l'empêchent tous deux de bouger. Le tuyau souple y entre par-derrière, celui à main par-devant. `inside` : son dedans, un tube NF de 50 à paroi de 3 mm, à vérifier au pied à coulisse ; `long` : depuis `PORT_FRONT` ; `stop` : du bord des tables au bout du tuyau souple, dedans. */
export const SLEEVE = { radius: 25, inside: 22, long: 100, stop: 129 }
/** Embout mâle qui entre dans tous les manchons, cotes de la fiche des embouts à étages : son gros bout, 42 dehors, 35 dedans, 40 de long ; du ruban remplit le jeu. Un sur le tuyau à main, son étage de 34 dans le tuyau ; un sur le flexible de l'aspirateur, dont le bout, 35 dehors, entre dedans. `out` : ce qui dépasse du manchon, pour le tirer. */
export const PLUG = { radius: 21, inside: 17.5, long: 40, out: 10 }
/** Planchette percée qui tient chaque arrivée : contreplaqué, vissé contre le dos de la poutre ; ses vis, depuis le haut de la poutre. */
export const BACKER = { wide: 90, high: 127, screws: [[-30, -15], [30, -15], [-30, -43], [30, -43]], long: 40 } as const
export const backers = (l: Layout) => Object.values(PORTS).map(({ x, y }) => {
  const beam = l.pieces.find((p) => p.name === 'Poutre de niveau' && p.from[0] < x && p.to[0] > x && p.to[2] > -200)!
  const [top, back] = [beam.to[1], beam.from[2]]
  return { what: 'Planchette d’une arrivée de tuyau', x, y, beam, from: [x - BACKER.wide / 2, top - BACKER.high, back - PANEL] as P3, to: [x + BACKER.wide / 2, top, back] as P3 }
})
export const holesOf = (l: Layout): { x: number; y: number }[] => [{ x: l.bays[1].x, y: HOLE.y }]
/**
 * Tuyau à main, pour nettoyer l'établi : un seul, qui va sur l'une ou l'autre arrivée. À la demande de l'utilisateur, depuis celle de gauche il atteint toute la moitié gauche, et depuis celle de droite toute la moitié droite,
 * jusqu'au milieu de la scie. Longueur à acheter, embout en plus ; `HAND_EASE` : le mou, pour le tenir en main sans tirer.
 */
export const HAND = 3400
export const HAND_EASE = 600
/** Du bout de l'arrivée au point le plus loin de sa moitié, au ras du haut du fond : il sort devant, remonte par-dessus le bord, puis va tout droit. */
export const reachOf = (l: Layout, side: Port): number => {
  const { x, y } = PORTS[side]
  const ends = side === 'left' ? [l.left, 0] : [0, l.right]
  const out = 60
  return PORT_FRONT + out - y + Math.max(...ends.map((e) => Math.hypot(e - x, l.settings.depth + out, BACK.height - BACK.below)))
}
/** Tenu par sa boîte, à la demande de l'utilisateur : depuis l'arrivée de gauche, il passe par-dessus le bord, à gauche de la perceuse à colonne, puis descend à 45° à travers les deux côtés. L'embout s'arrête à `gap` de l'axe de la mèche. */
export const DRILL_GAP = 30
export const drillHand = (l: Layout): { way: P3[]; from: P3; to: P3 } => {
  const t = TRAYS.find((q) => q.pass)!
  const { x, y } = PORTS.left
  const [bx, by, bz] = [t.x + t.wide / 2, t.bottom + PASS.y, -l.settings.depth + PASS.z]
  /** Sur la ligne des deux trous, `d` à droite du côté droit. */
  const on = (d: number): P3 => [bx + d, by - d, bz]
  const reach = l.bays[2].x - DRILL_GAP - bx
  const from = on(reach - NOZZLE.long / Math.SQRT2)
  return { way: rounded([[x, y, PLUG.out - PORT_FRONT], [x, y, 110], [x, 150, 110], [-2250, 260, -200], on(-190), from], 70, 8) as P3[], from, to: on(reach) }
}
export const DUCTS = ['saw', 'router', 'left', 'right'] as const
export type Duct = (typeof DUCTS)[number]
/** Tuyau à main : rangé, à la main au-dessus de la table, ou tenu dans sa boîte vers la mèche. */
export type Hand = false | 'table' | 'drill'
export type Port = keyof typeof PORTS
export const isPort = (id: Duct): id is Port => id in PORTS
/** Sortie du carter de l'affleureuse, lue sur sa 3D : hauteur, et derrière la face de la butée. */
const HOOD = { y: HOLE.y, back: 95 }
/** Haut de la sortie de sciure de la scie, tête levée, lu sur sa 3D : estimé. */
const SPOUT: P3 = [-62, 330, -120]
/** Sortie de la dégauchisseuse, à gauche, au-dessus du bois qui sort : 102 mm dehors et 64 dedans, dit sa notice ; sa place est estimée sur photo. `cone` : longueur de la réduction jusqu'au tuyau. */
export const PLANER_PORT = { at: [-205, 238, -400] as P3, inside: 32, cone: 30 }
/** Manchons rigides au-dessus de l'aspirateur, à la demande de l'utilisateur : le même tube, un par tuyau, collé dans la planche percée, juste sous la poutre. `front` : du bord des tables à leur bout, 2 mm devant la plaque de devant, assez en retrait pour le coude du flexible ; `stop` : au bout du tuyau souple, dedans ; `plug` : au bout de son embout (`PLUG`), dedans aussi. */
export const DOCK = { front: 67, long: 100, stop: 129, plug: 97 }
/** Hauteur sous les tables, juste sous les poutres, et bout des tuyaux devant, dans leur manchon. */
const [LANE, FRONT] = [-194, -DOCK.stop]
/** Les quatre bouts, de gauche à droite, depuis le milieu de l'aspirateur : scie, arrivée de gauche, arrivée de droite, affleureuse. */
const SPREAD = [-127, -50, 35, 120]
/** Ce que chacun aspire, écrit au-dessus de son trou, au marqueur, à la demande de l'utilisateur. */
const NAMES = [['SCIE', 'DÉGAU'], ['GAUCHE'], ['DROITE'], ['AFFLEU-', 'REUSE']]
/**
 * Planche percée qui tient les quatre bouts, à la demande de l'utilisateur : contreplaqué, vissé contre le dos de la poutre de niveau, au-dessus de l'aspirateur, entre les deux poutres hautes de côté : les bouts passent sous la poutre, et le flexible de l'aspirateur ne dépasse pas des tables, à sa demande. Les noms sont écrits sur la plaque de devant (`twins`).
 * `long`, `high` : sa taille ; `hole` : rayon des trous de celle de derrière, juste celui du tuyau ; devant, celui des manchons ; vis de 5 × 50.
 */
export const HOLDER = { long: 330, high: 135, hole: HOLE.radius, screw: 50 }
export const holder = (l: Layout) => {
  const beam = l.pieces.find((p) => p.name === 'Poutre de niveau' && p.from[0] < l.vacuum && p.to[0] > l.vacuum && p.to[2] > -200)!
  const top = beam.to[1]
  const from: P3 = [l.vacuum - HOLDER.long / 2, top - HOLDER.high, beam.from[2] - PANEL]
  const to: P3 = [l.vacuum + HOLDER.long / 2, top, beam.from[2]]
  const screws = [-148, -50, 50, 148].map((d, i): Screw => ({ at: [l.vacuum + d, top - (i % 2 ? 26 : 14), from[2]], axis: 2, dir: 1, long: HOLDER.screw }))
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
    screws: [-148, -50, 50, 148].map((d, i): Screw => ({ at: [l.vacuum + d, high - (i % 2 ? 26 : 14), back - PANEL], axis: 2, dir: 1, long: 40 })),
    pins: [a + THIN / 2, b - THIN / 2].map((x): Screw => ({ at: [x, high, REAR.z - BATTEN.thin / 2], axis: 1, dir: -1, long: BATTEN.long })),
  }
}
/**
 * Deuxième plaque percée, à la demande de l'utilisateur : la même que celle de derrière, contre le devant de la poutre. Un manchon tenu de chaque côté de la poutre, 5,8 cm, ne bascule plus. Ses vis passent entre celles de derrière.
 */
export const twins = (l: Layout) => {
  const back = holder(l)
  const make = (what: string, p: { from: P3; to: P3 }, holes: { x: number; y: number }[], beam: { from: P3; to: P3 }, spots: (readonly [number, number])[]) => {
    const [middle, near] = [(p.from[0] + p.to[0]) / 2, beam.to[2] + PANEL]
    return {
      what, holes, beam, from: [p.from[0], p.from[1], beam.to[2]] as P3, to: [p.to[0], p.to[1], near] as P3,
      screws: spots.map(([d, up]): Screw => ({ at: [middle + d, p.to[1] + up, near], axis: 2, dir: -1, long: 40 })),
    }
  }
  return [
    make('Planche des tuyaux, deuxième', back, back.holes, back.beam, [[-92, -14], [-92, -48], [78, -14], [78, -48]]),
    ...backers(l).map((k) => make('Planchette d’une arrivée de tuyau, deuxième', k, [{ x: k.x, y: k.y }], k.beam, [[-30, -29], [30, -29], [0, -15], [0, -43]])),
  ]
}
/** Hauteur du serflex de V8 : sous la multiprise, et au-dessus de la poutre de niveau. */
const TIED = -88
/** Serflex des tuyaux des machines, à la demande de l'utilisateur : sur V8, sous la multiprise, pour qu'il ne tombe pas quand on change de machine ; sur V10, en biais devant lui, pour le guider ; sur V12, pareil, pour celui de l'affleureuse. Ils passent entre le poteau et ses câbles. */
export const postTies = (l: Layout) => ([['V8', 'saw', TIED], ['V10', 'saw', -440], ['V12', 'router', -606]] as const).map(([mark, duct, y]) => {
  const post = l.pieces.find((p) => p.mark === mark)!
  const [x0, x1, z0, z1] = [post.from[0] - 1.2, post.to[0] + 1.2, post.from[2] - 1, post.to[2] + 1.2]
  const wide = 2 * HOSE.radius + 4
  const [up, z] = [HOSE.radius + 3, z1 + wide]
  const way: P3[] = mark === 'V8'
    ? [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1 + wide - 8, y, z1 - 6], [x1 + wide, y, z1 - 14], [x1 + wide, y, z0 + 10], [x1 + wide - 8, y, z0], [x0, y, z0]]
    : [[x0, y, z0], [x0, y + up, z1], [x0, y + up, z - 12], [x0 + 10, y + up - 6, z], [x1 - 10, y - up + 6, z], [x1, y - up, z - 12], [x1, y - up, z1], [x1, y, z0], [x0, y, z0]]
  return { mark, duct, post, way }
})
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
  /** Suspendu, devant les pieds, juste sous les poutres basses de côté, jamais par terre, à la demande de l'utilisateur ; et juste derrière l'aspirateur, devant le câble de la poutre basse. */
  const lows = l.pieces.filter((p) => p.name === 'Poutre basse de côté')
  const under1 = (a: number, b: number) => Math.min(...lows.filter((p) => p.to[0] > a - 40 && p.from[0] < b + 40).map((p) => p.from[1])) - HOSE.radius - 3
  const [feet, behind] = [l.rows.derrière + TALL + 22, -510]
  const port = ({ x, y }: { x: number; y: number }, to: number): P3[] => {
    const k = Math.sign(to - x)
    // à droite, la première poutre est plus basse : il remonte après elle
    const turn = x + k * 180
    const [first, then] = [under1(Math.min(x, turn), Math.max(x, turn)), under1(Math.min(turn, to), Math.max(turn, to))]
    const start = Number.isFinite(first) ? first : then
    return [[x, y, -SLEEVE.stop], [x, y, rear], [x, start, rear], [x + k * 60, start, feet], [turn, start, feet], [turn + k * 100, then, feet], [to - k * 80, then, feet], [to, then, behind], [to, LANE, behind], [to, LANE, FRONT]]
  }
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
  const beside = SEPARATOR.shift + SEPARATOR.wide / 2 + HOSE.radius + 23
  // contre V8, sous sa multiprise, puis contre le devant de V10 ; celui de l'affleureuse contre celui de V12 : un serflex sur chacun (`postTies`)
  const [v8, v10] = ['V8', 'V10'].map((mark) => l.pieces.find((p) => p.mark === mark)!)
  const [side, front] = [v8.to[0] + HOSE.radius + 2, v10.to[2] + HOSE.radius + 2]
  return {
    // sous le câble de la scie, derrière son bras et son cadre, devant V10, sous les poutres hautes de côté, puis jusque devant
    saw: make(planer ? 'Tuyau de la dégauchisseuse' : 'Tuyau de la scie', [
      ...(planer ? around : [[SPOUT[0], SPOUT[1], SPOUT[2] + SAW.fence], [SPOUT[0] - 24, SPOUT[1] - 25, SPOUT[2] + SAW.fence - 40], [-138, 270, -590]] as P3[]), [down, 110, inner - 24], [side, TIED + 30, inner - 24], [side, TIED - 30, inner - 24],
      // en diagonale de V8 vers V10, à la demande de l'utilisateur, au-dessus de la caisse à copeaux, puis entre elle et la coulisse
      [beside, l.separator.to[1] + HOSE.radius + 18, -606], [beside, low, -602],
      [edge - 36, low, front], [v10.to[0] + 6, low, front], [toSaw - 20, low, under], [toSaw, low, under], [toSaw, LANE, under], [toSaw, LANE, FRONT],
    ], planer ? HOSE.tight : HOSE.bend),
    router: make('Tuyau de l’affleureuse', [
      [x, HOOD.y, out], [x, HOLE.y, face + 6], [x, HOLE.y, rear], [x, deep + 90, rear], [near + 84, deep + 90, rear], [near + 84, deep, rear], [near + 28, deep, front], [near - 90, deep, front],
      // de V12, en diagonale jusque sous la planche, à la demande de l'utilisateur
      [toRouter, -290, under], [toRouter, LANE, under], [toRouter, LANE, FRONT],
    ], HOSE.tight),
    // droit sous la table jusque derrière, puis suspendu sous l'établi, devant les pieds, et derrière l'aspirateur : entre les tiroirs, les bacs et les poteaux, il n'y a pas la place
    left: make('Arrivée de gauche', port(PORTS.left, toLeft), HOSE.tight),
    right: make('Arrivée de droite', port(PORTS.right, toRight), HOSE.tight),
  }
}
/** Boucles de serflex, larges, qui pendent les tuyaux des deux arrivées aux poutres basses de derrière, à la demande de l'utilisateur : pas serrées, juste pour qu'ils ne traînent pas. `step` : entre deux, à peu près ; `slack` : jeu sous le tuyau. */
export const SLING = { step: 450, slack: 4, thick: 1.5, wide: 5 }
export const slings = (l: Layout) => {
  const all = hoses(l)
  return (['left', 'right'] as const).flatMap((id) => {
    const way = all[id].way.filter((p) => p[1] < -880 && Math.abs(p[2] - (l.rows.derrière + TALL + 22)) < 1)
    const [a, b] = [Math.min(...way.map((p) => p[0])) + 30, Math.max(...way.map((p) => p[0])) - 30]
    const n = Math.ceil((b - a) / SLING.step)
    return Array.from({ length: n + 1 }, (_, k) => {
      const wish = a + ((b - a) * k) / n
      // là où rien n'est posé sur la poutre, ni ne passe contre elle
      return [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].map((d) => wish + d * 20).flatMap((x) => {
        const beam = l.pieces.find((p) => /^Poutre (basse (de|du)|de liaison)/.test(p.name) && p.name !== 'Poutre basse de côté' && p.to[2] < -500 && x > p.from[0] + 10 && x < p.to[0] - 10)
        if (!beam || x < a - 1 || x > b + 1) return []
        const hose = way.reduce((p, q) => (Math.abs(q[0] - x) < Math.abs(p[0] - x) ? q : p))
        const from: P3 = [x - SLING.wide / 2, hose[1] - HOSE.radius - SLING.slack, beam.from[2] - 1]
        const to: P3 = [x + SLING.wide / 2, beam.to[1] + 1, beam.to[2] + 13]
        const clear = ![...l.pieces, ...l.rails, l.laser.shelf].some((q) => q !== beam && [0, 1, 2].every((i) => q.to[i] > from[i] - 4 && q.from[i] < to[i] + 4))
        return clear ? [{ id, x, beam, hose, from, to }] : []
      })[0]
    }).filter((s) => s !== undefined)
  })
}
/** Serflex sur H2 et H6, à la demande de l'utilisateur : ils tiennent chaque tuyau contre la poutre de niveau de derrière, juste avant qu'il descende. Il passe sous le tuyau, monte d'un côté devant la poutre, de l'autre derrière, et se ferme en biais dessus. */
export const beamTies = (l: Layout) => (['left', 'right'] as const).map((id) => {
  const { x, y } = PORTS[id]
  const beam = l.pieces.find((p) => p.name === 'Poutre de niveau' && p.to[2] < -500 && x > p.from[0] && x < p.to[0])!
  const [side, low, top, front, back] = [HOSE.radius + 3, y - HOSE.radius - 3, beam.to[1] + 2, beam.to[2] + 2, beam.from[2] - 2]
  const middle = (front + back) / 2
  const way: P3[] = [[x, low, middle], [x - side + 6, low + 4, front - 8], [x - side, y, front], [x - side, top, front], [x + side, top, back], [x + side, y, back], [x + side - 6, low + 4, back + 8], [x, low, middle]]
  return { id, x, beam, way }
})
/** Embout du tuyau à main, demande de l'utilisateur : un suceur long et fin, pour les coins. `long` : sa longueur ; `mouth` : sa fente, largeur et hauteur ; `sleeve` : le bout rond où entre le tuyau. Tailles supposées. */
export const NOZZLE = { long: 200, mouth: [32, 12], sleeve: 45 }
/** Tuyau à main, de son arrivée à son embout : il sort devant, longe le bord, et finit en biais au-dessus de la table, comme dans la main. */
export const handOf = (side: Port): P3[] => {
  const { x, y } = PORTS[side]
  /** Vers la gauche des deux côtés : jusqu'au bout de l'établi, ou jusqu'à la petite table. */
  const run = side === 'left' ? 350 : 850
  const at = (d: number, up: number, z: number): P3 => [x - d, up, z]
  return rounded([at(0, y, PLUG.out - PORT_FRONT), at(0, y, 110), at(0, 150, 110), at(run, 150, 110), at(run + 100, 209, -270), at(run + 250, 209, -420), at(run + 300, 149, -453)], 70, 8) as P3[]
}
/** L'embout, du tuyau à sa fente, dans le prolongement. */
export const nozzleOf = (side: Port): { from: P3; to: P3 } => {
  const way = handOf(side)
  const [a, from] = way.slice(-2)
  const d = Math.hypot(...from.map((v, i) => v - a[i]))
  return { from, to: from.map((v, i) => v + ((v - a[i]) / d) * NOZZLE.long) as P3 }
}
/** Place du tuyau à main rangé, à la demande de l'utilisateur : enroulé à plat à droite du laser, en ovale. Pas dessiné, à sa demande ; `npm run check:etabli` contrôle qu'il y tient. `wide`, `long` : dehors ; `rise` : d'un tour au suivant. Virages serrés, 54 mm au milieu du tuyau : forme supposée, le vrai peut être plus raide. */
export const COIL = { wide: 150, long: 540, rise: 2 * HOSE.radius + 1 }
export const coilOf = (l: Layout): P3[] => {
  const r = COIL.wide / 2 - HOSE.radius
  const run = COIL.long - COIL.wide
  const turn = 2 * run + 2 * Math.PI * r
  const [a, b] = l.laser.side
  // après l'arrêt d'urgence du laser, qui dépasse de 16 mm
  const [x, y, z] = [(a + 16 + b) / 2, l.laser.shelf.to[1] + HOSE.radius, -30 - COIL.long / 2]
  const steps = Math.round(HAND / 12)
  return Array.from({ length: steps + 1 }, (_, i): P3 => {
    const s = (i * HAND) / steps
    const d = s % turn
    const up = y + (s / turn) * COIL.rise
    if (d < run) return [x + r, up, z + run / 2 - d]
    if (d < run + Math.PI * r) { const t = (d - run) / r; return [x + r * Math.cos(t), up, z - run / 2 - r * Math.sin(t)] }
    if (d < 2 * run + Math.PI * r) return [x - r, up, z - run / 2 + d - run - Math.PI * r]
    const t = (d - 2 * run - Math.PI * r) / r
    return [x - r * Math.cos(t), up, z + run / 2 + r * Math.sin(t)]
  })
}
