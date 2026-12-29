import { BATTEN, layout, PANEL, START, THIN, type Layout, type P3 } from './layout.ts'
import { DRILL_SCREWS, machines, SKID, type Block, type MachineId } from './machines.ts'

/**
 * Vis à bois des structures en lambourde, tête cruciforme, avec de la colle : choix de l'utilisateur. `radius` : du corps ; `head` : de la tête, noyée à fleur ;
 * `clear` : demi-largeur gardée libre autour de chaque vis, pour qu'aucune n'en touche une autre.
 */
export const SCREW = { radius: 2.5, head: 5, clear: 4.5, tip: 4 }
/** `at` : le dessus de la tête ; `axis`, `dir` : où elle va. */
export interface Screw { at: P3; axis: 0 | 1 | 2; dir: 1 | -1; long: number }
interface Box { from: P3; to: P3 }

const meet = (a: Box, b: Box, by = 0) => a.from.every((v, i) => v < b.to[i] - by && b.from[i] < a.to[i] - by)
/** Le trou qu'elle prend dans le bois, avec sa marge. */
export const room = ({ at, axis, dir, long }: Screw, half = SCREW.clear): Box => {
  const from = at.map((v, i) => (i === axis ? Math.min(v, v + dir * long) : v - half)) as P3
  return { from, to: at.map((v, i) => (i === axis ? Math.max(v, v + dir * long) : v + half)) as P3 }
}
/** Place de la visseuse, juste devant la tête. */
export const access = ({ at, axis, dir }: Screw): Box => room({ at, axis, dir: -dir as 1 | -1, long: 60 }, 8)

/** Vis qui tiennent les cadres sur les glissières : pas dessinées, mais leur place reste libre. */
const kept = (id: MachineId, wood: Block[]): Screw[] => {
  const low = Math.min(...wood.map((k) => k.from[1])) + BATTEN.tall
  if (id === 'scie' || id === 'raboteuse') return [-SKID.screw, SKID.screw].flatMap((x) => SKID.at.map((d): Screw => ({ at: [x, low, -d], axis: 1, dir: -1, long: BATTEN.long })))
  return id === 'perceuse' ? DRILL_SCREWS.flatMap(([x, z]) => [-x, x].map((n): Screw => ({ at: [n, low, z], axis: 1, dir: -1, long: BATTEN.long }))) : []
}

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
      const long = [BATTEN.long, BATTEN.screw].find((n) => n >= thick(near) + 24 && n <= thick(near) + thick(far) - SCREW.tip)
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
  const wood = machines().find((m) => m.id === id)!.blocks.filter((k) => k.batten)
  const fixed = kept(id, wood)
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

/** Renforts des plateaux : une vis à chaque bout, à travers la traverse. */
export const stayScrews = (l: Layout): Screw[] => l.stays.flatMap((k) => ([1, -1] as const).map((dir): Screw => ({
  at: [dir > 0 ? k.from[0] - THIN : k.to[0] + THIN, -PANEL - BATTEN.tall / 2, (k.from[2] + k.to[2]) / 2], axis: 0, dir, long: BATTEN.long,
})))

/** Vis à acheter pour les cadres, par longueur. */
export const screwCount = () => {
  const all = machines().flatMap((m) => frameScrews(m.id).screws)
  return { short: all.filter((s) => s.long === BATTEN.screw).length, long: all.filter((s) => s.long === BATTEN.long).length, stays: stayScrews(layout(START)).length }
}
