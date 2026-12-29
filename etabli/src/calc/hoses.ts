/** Tuyaux souples des copeaux, demande de l'utilisateur : un sur la scie, un sur l'affleureuse. Leurs bouts libres arrivent devant, au-dessus de l'aspirateur, qui se branche sur l'un ou sur l'autre. Mêmes axes que `layout.ts`. */
import { lengthOf, rounded } from '#lib/hardware'
import { TALL, VACUUM, type Layout, type P3 } from './layout.ts'
import { ROUTER, SAW } from './machines.ts'

/** `radius` : dehors, tuyau de 35 mm dedans, supposé ; `bend` : son plus petit rayon ; `pipe` : flexible de l'aspirateur. */
export const HOSE = { radius: 21, bend: 50, pipe: 19 }
/** Trou dans le fond, droit derrière le carter de l'affleureuse, à la demande de l'utilisateur : le tuyau arrive par-derrière. `y` : son milieu, au-dessus de l'encoche du bas ; 60 mm de diamètre. */
export const HOLE = { y: 51, radius: 30 }
/** Sortie du carter de l'affleureuse, lue sur sa 3D : hauteur, et derrière la face de la butée. */
const HOOD = { y: 43, back: 95 }
/** Haut de la sortie de sciure de la scie, tête levée, lu sur sa 3D : estimé. */
const SPOUT: P3 = [-62, 330, -120]
/** Hauteur sous les tables, entre les poutres et le dessus de l'aspirateur, et bout des tuyaux devant. */
const [LANE, FRONT] = [-207, -58]
export interface Hose { label: string; way: P3[]; long: number; end: P3 }
/** `aligned` : la butée de l'affleureuse, 0 reculée à fond, 1 alignée avec le guide de la scie. */
export const hoses = (l: Layout, aligned = 0): { saw: Hose; router: Hose } => {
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
  const deep = -600
  const ends = [l.vacuum - 85, l.vacuum + 117]
  const under = -540
  const low = LANE - 100
  return {
    // sous le câble de la scie, derrière son bras et son cadre, devant V10, sous les poutres hautes de côté, puis jusque devant
    saw: make('Tuyau de la scie', [
      [SPOUT[0], SPOUT[1], SPOUT[2] + SAW.fence], [SPOUT[0] - 24, SPOUT[1] - 25, SPOUT[2] + SAW.fence - 40], [-138, 270, -590], [-138, 150, l.rows.derrière + TALL], [-138, low, l.rows.derrière + TALL],
      [300, low, l.rows.derrière + TALL], [352, low, l.rows.derrière + TALL + 27], [500, low, under], [ends[0], LANE, under + 90], [ends[0], LANE, FRONT],
    ]),
    router: make('Tuyau de l’affleureuse', [
      [x, HOOD.y, out], [x, HOLE.y, face + 6], [x, HOLE.y, rear], [x, deep + 42, rear], [1046, deep + 42, rear], [1042, deep, rear + 18], [978, deep, l.rows.derrière + TALL + 30], [900, deep, l.rows.derrière + TALL + 30],
      [ends[1], deep, under], [ends[1], LANE, under], [ends[1], LANE, FRONT],
    ]),
  }
}
/** Bout du flexible de l'aspirateur, de la cuve au tuyau choisi. */
export const hookUp = (l: Layout, to: Hose): P3[] => {
  const [x, y, z] = to.end
  const port: P3 = [l.vacuum, l.floor + 350, -VACUUM.front - VACUUM.depth / 2 + 162]
  return rounded([port, [port[0], port[1], 90], [x, y - 60, 90], [x, y, 45], [x, y, z]] as P3[], 60, 8) as P3[]
}
