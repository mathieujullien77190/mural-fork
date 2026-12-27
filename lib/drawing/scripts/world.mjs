// node lib/drawing/scripts/world.mjs <countries-50m.json>  →  lib/drawing/drawings/monde.json et monde-gris.json
// Carte du monde : frontières de Natural Earth (domaine public), prises dans le paquet npm world-atlas@2 (`npm pack world-atlas@2`). À relancer seulement si la carte change.
// Projection « Natural Earth » : la terre entière, sans l'étirer. Chaque frontière commune n'est tracée qu'une fois.
import { readFileSync } from 'node:fs'
import { inOrder, save } from './save.mjs'

const topo = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const { scale, translate } = topo.transform
const project = (lon, lat) => {
  const [l, p] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180]
  const p2 = p * p
  const p4 = p2 * p2
  return [l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))), p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))]
}
const [X, Y] = [project(180, 0)[0], project(0, 90)[1]]
const RATIO = Y / X
const place = ([lon, lat]) => {
  const [x, y] = project(lon, lat)
  return [(x / X + 1) / 2, (RATIO - y / X) / 2]
}
const degrees = topo.arcs.map((arc) => {
  let [x, y] = [0, 0]
  return arc.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]])
})
/** Bords artificiels : le méridien où la carte est coupée, et le pôle Sud. */
const isCut = ([a, b], [c, d]) => (Math.abs(a) > 179.98 && Math.abs(c) > 179.98) || (b < -89.9 && d < -89.9)

/** Douglas-Peucker : enlève les points qui ne changent rien à `tol` près. */
const simplify = (pts, tol) => {
  if (pts.length < 3) return pts
  const [[x0, y0], [x1, y1]] = [pts[0], pts[pts.length - 1]]
  const n = Math.hypot(x1 - x0, y1 - y0)
  let [far, at] = [0, 0]
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]
    const d = n > 1e-9 ? Math.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / n : Math.hypot(x - x0, y - y0)
    if (d > far) [far, at] = [d, i]
  }
  return far <= tol ? [pts[0], pts[pts.length - 1]] : [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)]
}

// ---- pays : polygones, voisins ----
const countries = topo.objects.countries.geometries.map((g) => ({ name: g.properties?.name, polygons: g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [] }))
const id = (a) => (a < 0 ? ~a : a)
const owners = new Map()
countries.forEach((c, i) => c.polygons.flat(2).forEach((a) => owners.set(id(a), (owners.get(id(a)) ?? new Set()).add(i))))

// ---- frontières et côtes : un arc = un trait, puis les arcs bout à bout sont recollés ----
const lines = []
for (const a of owners.keys()) {
  let run = [degrees[a][0]]
  const end = () => {
    if (run.length > 1) lines.push(run.map(place))
  }
  for (let i = 1; i < degrees[a].length; i++) {
    const [p, q] = [degrees[a][i - 1], degrees[a][i]]
    if (isCut(p, q)) {
      end()
      run = []
    } else if (Math.abs(q[0] - p[0]) > 180) {
      // passe le méridien 180° : le trait s'arrête au bord et reprend en face
      const [side, lat] = [Math.sign(p[0]) * 180, (p[1] + q[1]) / 2]
      run.push([side, lat])
      end()
      run = [[-side, lat]]
    }
    run.push(degrees[a][i])
  }
  end()
}
const key = (p) => p.map((v) => Math.round(v * 1e6)).join()
const ends = new Map()
const put = (l) => [l[0], l[l.length - 1]].forEach((p) => ends.set(key(p), (ends.get(key(p)) ?? new Set()).add(l)))
const drop = (l) => [l[0], l[l.length - 1]].forEach((p) => ends.get(key(p))?.delete(l))
lines.forEach(put)
const joined = []
const waiting = new Set(lines)
for (const first of lines) {
  if (!waiting.has(first)) continue
  waiting.delete(first)
  drop(first)
  let line = first
  for (let turn = 0; turn < 2; turn++) {
    for (;;) {
      const next = [...(ends.get(key(line[line.length - 1])) ?? [])][0]
      if (!next) break
      waiting.delete(next)
      drop(next)
      line = [...line, ...(key(next[0]) === key(line[line.length - 1]) ? next : [...next].reverse()).slice(1)]
    }
    line = [...line].reverse()
  }
  joined.push(line)
}
const span = (l) => Math.max(...[0, 1].map((k) => Math.max(...l.map((p) => p[k])) - Math.min(...l.map((p) => p[k]))))
/** Îlots de moins de 2 mm sur une carte de 2,3 m : de simples taches d'encre. */
const borders = joined.filter((l) => span(l) > 0.0009).map((l) => simplify(l, 0.00015))
const edge = Array.from({ length: 181 }, (_, i) => place([180, 90 - i]))
borders.push([...edge, ...edge.map(([x, y]) => [1 - x, y]).reverse(), edge[0]])
save('monde', RATIO, inOrder(borders))

// ---- gris : quatre teintes, jamais la même entre deux voisins ----
const near = countries.map(() => new Set())
for (const set of owners.values()) for (const a of set) for (const b of set) if (a !== b) near[a].add(b)
let seed = 1
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
let shade
let clash
// l'ordre de coloriage décide de tout : on le brouille un peu jusqu'à ce qu'aucun voisin ne se ressemble
for (let run = 0; run < 3000 && clash !== 0; run++) {
shade = new Map()
clash = 0
const used = [0, 0, 0, 0]
const rank = near.map((n) => n.size + run * 0.01 * random())
const order = countries.map((_, i) => i).sort((a, b) => rank[b] - rank[a])
for (const i of order) {
  if (countries[i].name === 'Antarctica') continue
  const taken = new Set([...near[i]].map((j) => shade.get(j)))
  const free = [0, 1, 2, 3].filter((v) => !taken.has(v)).sort((a, b) => used[a] - used[b])
  if (!free.length) clash++
  const v = free[0] ?? 0
  shade.set(i, v)
  used[v]++
}
}
if (clash) console.log('voisins de même teinte :', clash)
/** Angle et écart des hachures (part de la largeur) pour chaque teinte ; la première reste blanche. */
const TINTS = [null, [-45, 1 / 220], [45, 1 / 360], [-45, 1 / 560]]
const hatches = []
const globe = [...edge, ...edge.map(([x, y]) => [1 - x, y]).reverse()]
/** Où la ligne y coupe un contour. */
const crossings = (ring, y) => ring.flatMap(([x0, y0], k) => {
  const [x1, y1] = ring[(k + 1) % ring.length]
  return y0 <= y !== y1 <= y ? [x0 + ((y - y0) * (x1 - x0)) / (y1 - y0)] : []
})
/** Longitudes suivies sans saut au méridien 180° : le contour peut dépasser la carte, on le recoupe ensuite. */
const unwrap = (ring) => {
  let shift = 0
  return ring.map(([lon, lat], i) => {
    if (i && lon - ring[i - 1][0] > 180) shift -= 360
    if (i && lon - ring[i - 1][0] < -180) shift += 360
    return [lon + shift, lat]
  })
}
for (const [i, v] of shade) {
  if (!TINTS[v]) continue
  const [deg, pitch] = TINTS[v]
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]
  const turn = ([x, y]) => [x * c + y * s, y * c - x * s]
  const around = globe.map(turn)
  for (const polygon of countries[i].polygons) for (const shift of [0, -360, 360]) {
    // repère tourné : les hachures y sont horizontales
    const flat = polygon.map((ring) => unwrap(ring.flatMap((a) => (a < 0 ? [...degrees[~a]].reverse() : degrees[a]).slice(1))).map(([lon, lat]) => [lon + shift, lat]))
    if (!flat[0].some(([lon]) => Math.abs(lon) < 180)) continue
    const rings = flat.map((ring) => ring.map(place).map(turn))
    const ys = rings[0].map((p) => p[1])
    for (let n = Math.ceil(Math.min(...ys) / pitch); n * pitch <= Math.max(...ys); n++) {
      const y = n * pitch
      const [west, east] = crossings(around, y).sort((a, b) => a - b)
      if (east === undefined) continue
      const cuts = rings.flatMap((ring) => crossings(ring, y)).sort((a, b) => a - b).map((x) => Math.min(east, Math.max(west, x)))
      for (let k = 0; k + 1 < cuts.length; k += 2) if (cuts[k + 1] - cuts[k] > 0.0012) hatches.push([[cuts[k], y], [cuts[k + 1], y]].map(([u, w]) => [u * c - w * s, u * s + w * c]))
    }
  }
}
save('monde-gris', RATIO, [...inOrder(borders), ...inOrder(hatches)])
