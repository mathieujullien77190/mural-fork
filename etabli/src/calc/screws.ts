import { BATTEN, layout, PANEL, START, STORE, THIN, type Layout, type P3 } from './layout.ts'
import { machines, SKID, skids, SLEEPER, type Block, type MachineId } from './machines.ts'

/**
 * Vis à bois des structures en lambourde, tête cruciforme, avec de la colle : choix de l'utilisateur. `radius` : du corps ; `head` : de la tête ; `sunk` : elle est enfoncée d'autant sous le bois, dans un creux de rayon `hole`, à la demande de l'utilisateur ;
 * `clear` : demi-largeur gardée libre autour de chaque vis, pour qu'aucune n'en touche une autre.
 */
export const SCREW = { radius: 2.5, head: 5, sunk: 2, hole: 5.6, clear: 4.5, tip: 4 }
/** `at` : la surface du bois, au-dessus de la tête ; `axis`, `dir` : où elle va. */
export interface Screw { at: P3; axis: 0 | 1 | 2; dir: 1 | -1; long: number }
interface Box { from: P3; to: P3 }

const meet = (a: Box, b: Box, by = 0) => a.from.every((v, i) => v < b.to[i] - by && b.from[i] < a.to[i] - by)
/** Le trou qu'elle prend dans le bois, creux compris, avec sa marge. */
export const room = ({ at, axis, dir, long }: Screw, half = SCREW.clear): Box => {
  const end = dir * (long + SCREW.sunk)
  const from = at.map((v, i) => (i === axis ? Math.min(v, v + end) : v - half)) as P3
  return { from, to: at.map((v, i) => (i === axis ? Math.max(v, v + end) : v + half)) as P3 }
}
/** Place de la visseuse, juste devant la tête. */
export const access = ({ at, axis, dir }: Screw): Box => room({ at, axis, dir: -dir as 1 | -1, long: 60 }, 8)

const woodOf = (id: MachineId) => machines().find((m) => m.id === id)!.blocks.filter((k) => k.look === 'bois')
/** Vis qui tiennent une machine, dans ses glissières ou dans les patins, sans colle : à enlever pour la sortir. */
export const holdScrews = (id: MachineId): Screw[] => {
  const wood = woodOf(id).filter((k) => k.batten)
  if (id === 'affleureuse') return wood.flatMap((k) => [-SLEEPER.screw, SLEEPER.screw].map((x): Screw => ({ at: [x, k.to[1], (k.from[2] + k.to[2]) / 2], axis: 1, dir: -1, long: BATTEN.screw })))
  const low = Math.min(...wood.map((k) => k.from[1])) + BATTEN.tall
  const inner = Math.min(...wood.filter((k) => k.what.endsWith('longeron') && k.from[0] > 0).map((k) => k.from[0]))
  if (id === 'scie' || id === 'raboteuse') return ([-1, 1] as const).flatMap((k) => SKID.hold.map(([d, up]): Screw => ({ at: [k * inner, low - BATTEN.tall / 2 + up, -d], axis: 0, dir: k, long: BATTEN.long })))
  return []
}

/** Vis des patins du centre dans leurs glissières, à demeure. */
export const skidScrews = (): Screw[] => skids().flatMap((p) => SKID.at.map((d): Screw => ({ at: [(p.from[0] + p.to[0]) / 2, p.to[1], -d], axis: 1, dir: -1, long: BATTEN.long })))
/** Celles des lambourdes qui guident la raboteuse rangée : par-dessus, dans les poutres basses de côté. */
export const storeScrews = (l: Layout): Screw[] => l.store.guides.flatMap((p) => STORE.screws.map((d): Screw => ({ at: [(p.from[0] + p.to[0]) / 2, p.to[1], -d], axis: 1, dir: -1, long: BATTEN.long })))
/** Celles de ses butées : deux chacune, à plat, jusque dans le poteau du fond. */
export const stopScrews = (l: Layout): Screw[] => l.store.stops.flatMap((p, i) => [15, 43].map((up): Screw => ({ at: [i ? p.from[0] : p.to[0], p.from[1] + up, (p.from[2] + p.to[2]) / 2], axis: 0, dir: i ? 1 : -1, long: BATTEN.long })))
/** Celles des appuis de derrière, sous la CNC et l'étage de la perceuse : deux à chaque bout, à travers l'appui de côté, avec de la colle. */
export const rackScrews = (l: Layout): Screw[] => [l.mill.rear, l.rack.rear].flatMap(({ from, to }) => ([1, -1] as const).flatMap((dir) => [15, 43].map((up): Screw => (
  { at: [dir > 0 ? from[0] - BATTEN.thin : to[0] + BATTEN.thin, from[1] + up, (from[2] + to[2]) / 2], axis: 0, dir, long: BATTEN.long }
))))
/** Celles des appuis de côté : deux dans chaque poteau, en biais l'une de l'autre, avec de la colle. */
export const cleatScrews = (l: Layout): Screw[] => [l.mill, l.rack].flatMap(({ cleats }) => cleats.flatMap(({ from, to }, i) => l.posts
  .filter((p) => Math.abs(i ? p.from[0] - to[0] : p.to[0] - from[0]) < 0.1)
  .flatMap((p) => [[-14, 15], [14, 43]].map(([d, up]): Screw => ({ at: [i ? from[0] : to[0], from[1] + up, (p.from[2] + p.to[2]) / 2 + d], axis: 0, dir: i ? 1 : -1, long: BATTEN.screw })))))
/** Façons de placer les vis dans un contact : deux en diagonale quand il y a la place, pour ne pas fendre le bois ; sinon deux sur une ligne ; sinon une seule. */
const layouts = (wide: number, high: number): [number, number][][] => {
  const steps = (size: number) => (size > 40 ? [14, 18, 21, 10, 7] : [6, 8])
  const alone = (size: number) => (size > 40 ? [0, 7, -7, 14, -14, 20, -20] : [0, 6, -6, 8, -8])
  const ones = alone(wide).flatMap((u) => alone(high).map((v): [number, number][] => [[u, v]]))
  if (Math.max(wide, high) <= 40) return ones
  const across = steps(wide).flatMap((u) => steps(high).flatMap((v) => [1, -1].map((k): [number, number][] => [[-u, -v * k], [u, v * k]])))
  const row = steps(Math.max(wide, high)).flatMap((n) => alone(Math.min(wide, high)).map((m): [number, number][] => (wide >= high ? [[-n, m], [n, m]] : [[m, -n], [m, n]])))
  return [...across, ...row, ...ones]
}

export const joints = (wood: Block[]) => wood.flatMap((a, i) => wood.slice(i + 1).flatMap((c) => {
  const share = [0, 1, 2].map((k) => Math.min(a.to[k], c.to[k]) - Math.max(a.from[k], c.from[k]))
  const axis = share.findIndex((v) => Math.abs(v) < 0.01) 
  return axis < 0 || share.filter((v) => v > 20).length !== 2 ? [] : [{ a, c, axis: axis as 0 | 1 | 2, share }]
}))

/** Vissées en dernier, machine posée : elles ne gênent pas la visseuse avant. */
export const LATE = /sous la scie$/
type Joint = ReturnType<typeof joints>[number]
const place = (list: Joint[], wood: Block[], fixed: Screw[]) => {
  const [screws, missed]: [Screw[], Joint[]] = [[], []]
  for (const joint of list) {
    const { a, c, axis, share } = joint
    const [u, v] = [0, 1, 2].filter((k) => k !== axis)
    const middle = a.from.map((_, k) => (Math.min(a.to[k], c.to[k]) + Math.max(a.from[k], c.from[k])) / 2) as P3
    const thick = (k: Block) => k.to[axis] - k.from[axis]
    const free = (s: Screw) => ![...screws, ...fixed].some((o) => meet(room(s), room(o))) && !wood.some((k) => !LATE.test(k.what) && meet(access(s), k, 0.1))
    // par le bois le plus mince d'abord ; la vis la plus longue qui ne ressort pas
    const good = [[a, c], [c, a]].sort((p, q) => thick(p[0]) - thick(q[0])).flatMap(([near, far]) => {
      const long = [BATTEN.long, BATTEN.screw].find((n) => n >= thick(near) + 24 && n <= thick(near) + thick(far) - SCREW.tip - SCREW.sunk)
      if (!long) return []
      const dir: 1 | -1 = far.from[axis] >= near.to[axis] - 0.01 ? 1 : -1
      return layouts(share[u], share[v]).map((spots) => spots.map(([p, q]): Screw => {
        const at = [...middle] as P3
        at[u] += p
        at[v] += q
        at[axis] = dir > 0 ? near.from[axis] : near.to[axis]
        return { at, axis, dir, long }
      }))
    }).sort((p, q) => q.length - p.length).find((spots) => spots.every(free))
    if (good) screws.push(...good)
    else missed.push(joint)
  }
  return { screws, missed }
}
const known = new Map<MachineId, { screws: Screw[]; missed: string[] }>()
/** Vis d'une machine. `missed` : les croisements où rien n'a trouvé sa place. Les plus difficiles passent en premier, et on recommence tant qu'il en manque. */
export const frameScrews = (id: MachineId) => {
  const done = known.get(id)
  if (done) return done
  const wood = woodOf(id).filter((k) => k.batten)
  const fixed = holdScrews(id)
  let list = joints(wood)
  let best = place(list, wood, fixed)
  for (let n = 0, now = best; n < 40 && now.missed.length; n++) {
    const hard = new Set(now.missed)
    list = [...list.filter((j) => hard.has(j)), ...list.filter((j) => !hard.has(j))]
    now = place(list, wood, fixed)
    if (now.missed.length < best.missed.length) best = now
  }
  const out = { screws: best.screws, missed: best.missed.map(({ a, c }) => `${a.what} et ${c.what}`) }
  known.set(id, out)
  return out
}

/** Creux des têtes dans une pièce : ceux qui s'ouvrent sur une de ses faces. */
export const holesIn = ({ from, to }: Box, list: Screw[]) => list
  .filter(({ at, axis, dir }) => Math.abs(at[axis] - (dir > 0 ? from : to)[axis]) < 0.01 && at.every((v, i) => i === axis || (v > from[i] && v < to[i])))
  .map(({ at, axis, dir }) => ({ at, axis, out: -dir, depth: SCREW.sunk, radius: SCREW.hole }))

/** Hauteur, au-dessus du bas du renfort, de la vis au bout où passe un câble de prise : sous son trou, jamais dedans. */
export const STAY_LOW = 11
/** Renforts des plateaux : une vis à chaque bout, à travers la traverse, au milieu de la hauteur, ou plus bas à côté d'un trou de câble. */
export const stayScrews = (l: Layout): Screw[] => l.stays.flatMap((k) => ([1, -1] as const).map((dir): Screw => {
  const end = dir > 0 ? k.from[0] : k.to[0]
  const wired = l.pierced.some((q) => q.stay === k && Math.abs(q.x - end) < BATTEN.long)
  return { at: [end - dir * THIN, wired ? k.from[1] + STAY_LOW : (k.from[1] + k.to[1]) / 2, (k.from[2] + k.to[2]) / 2], axis: 0, dir, long: BATTEN.long }
}))

/** Vis à acheter pour les cadres, par longueur. */
export const screwCount = () => {
  const all = machines().flatMap((m) => frameScrews(m.id).screws)
  return { short: all.filter((s) => s.long === BATTEN.screw).length, long: all.filter((s) => s.long === BATTEN.long).length, stays: stayScrews(layout(START)).length }
}
