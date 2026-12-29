/** Tuyaux souples des copeaux, demande de l'utilisateur : un sur la scie, un sur l'affleureuse. Leurs bouts libres arrivent devant, au-dessus de l'aspirateur, qui se branche sur l'un ou sur l'autre. Mêmes axes que `layout.ts`. */
import { lengthOf, rounded } from '#lib/hardware'
import { TALL, VACUUM, type Layout, type P3 } from './layout.ts'
import { ROUTER, SAW } from './machines.ts'

/** `radius` : dehors, tuyau de 35 mm dedans, supposé ; `bend` : son plus petit rayon ; `pipe` : flexible de l'aspirateur. */
export const HOSE = { radius: 21, bend: 50, pipe: 19 }
/** Trous dans le fond, demande de l'utilisateur. Le tuyau de l'affleureuse passe droit derrière son carter, au-dessus de l'encoche du bas ; à gauche, près de la perceuse, et à droite de l'affleureuse, une prise d'aspiration où se branche un tuyau à main. 60 mm de diamètre. */
export const HOLE = { y: 51, radius: 30 }
export const PORTS = { left: { x: -1500, y: 110 }, right: { x: 1735, y: 110 } }
export const holesOf = (l: Layout): { x: number; y: number }[] => [{ x: l.bays[1].x, y: HOLE.y }, PORTS.left, PORTS.right]
/** Tuyau à main, pour nettoyer l'établi : un seul, qui va sur l'une ou l'autre prise. Longueur à acheter. */
export const HAND = 2500
export const DUCTS = ['saw', 'router', 'left', 'right'] as const
export type Duct = (typeof DUCTS)[number]
/** Sortie du carter de l'affleureuse, lue sur sa 3D : hauteur, et derrière la face de la butée. */
const HOOD = { y: 43, back: 95 }
/** Haut de la sortie de sciure de la scie, tête levée, lu sur sa 3D : estimé. */
const SPOUT: P3 = [-62, 330, -120]
/** Hauteur sous les tables, entre les poutres et le dessus de l'aspirateur, et bout des tuyaux devant. */
const [LANE, FRONT] = [-207, -58]
export interface Hose { label: string; way: P3[]; long: number; end: P3 }
/** `aligned` : la butée de l'affleureuse, 0 reculée à fond, 1 alignée avec le guide de la scie. */
export const hoses = (l: Layout, aligned = 0): Record<Duct, Hose> => {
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
  const [toSaw, toLeft, toRight, toRouter] = [-135, -50, 35, 120].map((d) => l.vacuum + d)
  /** Au sol, devant les pieds ; et juste derrière l'aspirateur, devant le câble de la poutre basse. */
  const [ground, feet, behind] = [l.floor + HOSE.radius + 3, l.rows.derrière + TALL + 22, -510]
  const port = ({ x, y }: { x: number; y: number }, to: number): P3[] => {
    const k = Math.sign(to - x)
    return [[x, y, face], [x, y, rear], [x, ground, rear], [x + k * 60, ground, feet], [to - k * 80, ground, feet], [to, ground, behind], [to, LANE, behind], [to, LANE, FRONT]]
  }
  const under = -540
  const low = LANE - 100
  return {
    // sous le câble de la scie, derrière son bras et son cadre, devant V10, sous les poutres hautes de côté, puis jusque devant
    saw: make('Tuyau de la scie', [
      [SPOUT[0], SPOUT[1], SPOUT[2] + SAW.fence], [SPOUT[0] - 24, SPOUT[1] - 25, SPOUT[2] + SAW.fence - 40], [-138, 270, -590], [-138, 150, l.rows.derrière + TALL], [-138, low, l.rows.derrière + TALL],
      [300, low, l.rows.derrière + TALL], [352, low, l.rows.derrière + TALL + 27], [455, low, under], [toSaw, LANE - 20, under + 60], [toSaw, LANE, under + 130], [toSaw, LANE, FRONT],
    ]),
    router: make('Tuyau de l’affleureuse', [
      [x, HOOD.y, out], [x, HOLE.y, face + 6], [x, HOLE.y, rear], [x, deep + 90, rear], [1034, deep + 90, rear], [1034, deep, rear], [978, deep, l.rows.derrière + TALL + 30], [900, deep, l.rows.derrière + TALL + 30],
      [toRouter, deep, under], [toRouter, LANE, under], [toRouter, LANE, FRONT],
    ]),
    // du fond jusqu'au sol, puis sous l'établi, devant les pieds, et derrière l'aspirateur : entre les tiroirs, les bacs et les poteaux, il n'y a pas la place
    left: make('Prise de gauche', port(PORTS.left, toLeft)),
    right: make('Prise de droite', port(PORTS.right, toRight)),
  }
}
/** Tuyau à main posé sur la table, de sa prise à son embout. */
export const handOf = (l: Layout, side: 'left' | 'right'): P3[] => {
  const { x, y } = PORTS[side]
  const [face, lie] = [-l.settings.depth, HOSE.pipe + 1]
  const way: P3[] = side === 'left'
    ? [[x, y, face], [x, y, -470], [x - 20, lie, -350], [x - 60, lie, -120], [x - 560, lie, -110], [x - 850, lie, -330], [x - 1180, lie, -200], [x - 1260, lie + 45, -200]]
    : [[x, y, face], [x, y, -470], [x + 25, lie, -350], [x + 60, lie, -120], [x + 240, lie, -110], [x + 330, lie, -330], [x + 430, lie, -330], [x + 500, lie + 45, -330]]
  return rounded(way, 70, 8) as P3[]
}
/** Bout du flexible de l'aspirateur, de la cuve au tuyau choisi. */
export const hookUp = (l: Layout, to: Hose): P3[] => {
  const [x, y, z] = to.end
  const port: P3 = [l.vacuum, l.floor + 350, -VACUUM.front - VACUUM.depth / 2 + 162]
  return rounded([port, [port[0], port[1], 90], [x, y - 60, 90], [x, y, 45], [x, y, z]] as P3[], 60, 8) as P3[]
}
