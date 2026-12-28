import type { End, Vec } from './wiring.ts'

// Tracé des fils, sans dessin : virages en arc, et fils torsadés d'une broche à l'autre, d'un seul tenant. Aucune dépendance.

const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const sub = (a: Vec, b: Vec): Vec => add(a, b, -1)
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const size = (a: Vec) => Math.hypot(...a)
const unit = (a: Vec): Vec => {
  const n = size(a) || 1
  return [a[0] / n, a[1] / n, a[2] / n]
}
/** Longueur d'une ligne. */
export const lengthOf = (pts: readonly Vec[]): number => pts.reduce((n, p, i) => n + (i ? size(sub(p, pts[i - 1])) : 0), 0)

/** Ligne par des points, chaque angle remplacé par un arc de rayon `bend`, moins s'il n'y a pas la place. Un point tous les `step` mm au plus. `straight` : bout laissé droit à chaque extrémité. */
export const rounded = (way: readonly Vec[], bend: number, step = 5, straight = 0): Vec[] => {
  const legs = way.slice(1).map((p, i) => ({ dir: unit(sub(p, way[i])), long: size(sub(p, way[i])) }))
  // recul voulu depuis chaque angle, puis partagé entre les deux angles d'un même côté
  const turn = way.map((_, i) => (i && i < way.length - 1 ? Math.acos(Math.max(-1, Math.min(1, dot(legs[i - 1].dir, legs[i].dir)))) : 0))
  const want = turn.map((a) => bend * Math.tan(Math.min(a, 3) / 2))
  const back = [...want]
  legs.forEach(({ long }, i) => {
    const room = Math.max(0, long - (i === 0 ? straight : 0) - (i === legs.length - 1 ? straight : 0))
    const k = Math.min(1, room / (want[i] + want[i + 1] || 1))
    back[i] = Math.min(back[i], want[i] * k)
    back[i + 1] = Math.min(back[i + 1], want[i + 1] * k)
  })
  const out: Vec[] = [way[0]]
  const go = (p: Vec) => {
    const from = out[out.length - 1]
    const d = sub(p, from)
    const n = Math.ceil(size(d) / step)
    for (let k = 1; k <= n; k++) out.push(add(from, d, k / n))
  }
  for (let i = 1; i < way.length - 1; i++) {
    const [a, b] = [legs[i - 1].dir, legs[i].dir]
    if (turn[i] < 0.02 || back[i] < 0.01) {
      go(way[i])
      continue
    }
    const from = add(way[i], a, -back[i])
    go(from)
    const r = back[i] / Math.tan(turn[i] / 2)
    const side = unit(sub(b, add([0, 0, 0], a, dot(a, b))))
    const n = Math.max(3, Math.ceil(turn[i] / 0.16), Math.ceil((r * turn[i]) / step))
    for (let k = 1; k <= n; k++) {
      const t = (turn[i] * k) / n
      out.push(add(add(from, a, r * Math.sin(t)), side, r * (1 - Math.cos(t))))
    }
  }
  go(way[way.length - 1])
  // deux points presque confondus feraient un pli
  return out.filter((p, i) => !i || i === out.length - 1 || size(sub(p, out[i - 1])) > 0.3)
}

export interface Bundle {
  /** Milieu du faisceau. */
  centre: Vec[]
  /** Un fil par broche, de la broche `a` à la broche `b`. */
  wires: Vec[][]
  /** Rayon d'un fil. */
  r: number
}
/**
 * Fils torsadés ensemble, dans un rayon `r`, d'une fiche à l'autre. `way` : du `grip` de `a` à celui de `b`.
 * Ils quittent leurs broches tout droit, puis se rejoignent sans se croiser : le tour complet est ajusté pour arriver en face des broches de `b`.
 */
export const bundle = (a: End, b: End, way: readonly Vec[], r: number, bend: number): Bundle => {
  const foot = ({ grip, out, pins }: End) => add(grip, out, -dot(sub(grip, pins[0]), out))
  const centre = rounded([foot(a), ...way, foot(b)], bend, 5, 2)
  const count = a.pins.length
  const s = Math.sin(Math.PI / count)
  const wire = ((r * s) / (1 + s)) * 0.86
  const far = [0]
  for (let i = 1; i < centre.length; i++) far.push(far[i - 1] + size(sub(centre[i], centre[i - 1])))
  const total = far[far.length - 1]
  // repère porté de point en point : pas de vrille parasite dans les virages
  let side: Vec = Math.abs(a.out[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]
  const frames = centre.map((_, i): [Vec, Vec] => {
    const along = unit(sub(centre[Math.min(i + 1, centre.length - 1)], centre[Math.max(i - 1, 0)]))
    side = unit(add(side, along, -dot(side, along)))
    return [side, cross(along, side)]
  })
  const flat = (pins: Vec[], from: Vec, [u, v]: [Vec, Vec]) => pins.map((p) => [dot(sub(p, from), u), dot(sub(p, from), v)])
  const pa = flat(a.pins, centre[0], frames[0])
  const pb = flat(b.pins, centre[centre.length - 1], frames[frames.length - 1])
  const angle = (p: number[][]) => Math.atan2(p[count - 1][1] - p[0][1], p[count - 1][0] - p[0][0])
  const [from, to] = [angle(pa), angle(pb)]
  const turns = Math.max(0, Math.round((total - 40) / 60 - (to - from) / (2 * Math.PI)))
  const spin = to - from + turns * 2 * Math.PI
  // quatre broches en ligne : celles des bouts restent dessus, les deux du milieu passent l'une au-dessus, l'autre au-dessous
  const slots = count === 4 ? [Math.PI, Math.PI / 2, -Math.PI / 2, 0] : count === 3 ? [Math.PI, Math.PI / 2, 0] : Array.from({ length: count }, (_, i) => Math.PI * (1 - i))
  const ease = (d: number) => {
    const t = Math.max(0, Math.min(1, (d - 3) / 14))
    return t * t * (3 - 2 * t)
  }
  const wires = a.pins.map((_, k) =>
    centre.map((p, i) => {
      const w = from + slots[k] + spin * Math.max(0, Math.min(1, (far[i] - 17) / (total - 34)))
      const [ka, kb] = [1 - ease(far[i]), 1 - ease(total - far[i])]
      const ring = [(r - wire) * Math.cos(w), (r - wire) * Math.sin(w)]
      const [x, y] = [0, 1].map((m) => ring[m] * (1 - ka - kb) + pa[k][m] * ka + pb[k][m] * kb)
      return add(add(p, frames[i][0], x), frames[i][1], y)
    }),
  )
  return { centre, wires, r: wire }
}
