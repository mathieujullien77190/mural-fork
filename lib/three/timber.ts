import * as THREE from 'three'
import { inkEdges, underInk } from './edges.ts'
import { canvasTexture, woodMaterials } from './materials.ts'
import { quality } from './quality.ts'

type P3 = [x: number, y: number, z: number]
let plyFace: THREE.Material | undefined
const plyEdges = new Map<number, THREE.Material>()
/** Contreplaqué : dessus au fil du bois, tranche plus sombre où se voient ses plis, comme sur les autres modèles. */
export const plywood = (thick: number): THREE.Material[] => {
  if (!plyFace) {
    const { face } = woodMaterials()
    face.color.set(0xffdcae)
    plyFace = underInk(face)
  }
  let edge = plyEdges.get(thick)
  if (!edge) {
    const count = thick < 4 ? 3 : thick < 8 ? 5 : 7
    const map = canvasTexture(8, 140, (c) => {
      for (let i = 0; i < count; i++) {
        c.fillStyle = i % 2 ? '#6f4522' : '#b98249'
        c.fillRect(0, (i * 140) / count, 8, 140 / count + 1)
      }
    })
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    // ExtrudeGeometry donne v = 1 - profondeur
    map.repeat.set(1 / 24, 1 / thick)
    map.offset.y = -1 / thick
    plyEdges.set(thick, (edge = underInk(new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide }))))
  }
  return [plyFace, edge]
}
/** Logement d'un écrou, percé dans une face : son milieu, sur la face, et vers où il s'ouvre. */
export interface Pocket {
  at: P3
  axis: 0 | 1 | 2
  out: number
  depth: number
  radius: number
  /** Il traverse : pas de fond, et ouvert aussi de l'autre côté. */
  through?: boolean
}
/** Boîte percée de logements, depuis son coin : faces trouées, parois et fonds. */
const drilled = (size: number[], pockets: Pocket[]) => {
  const [pos, normal]: [number[], number[]] = [[], []]
  /** Triangle tourné vers `n`. */
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, n: THREE.Vector3) => {
    const turned = b.clone().sub(a).cross(c.clone().sub(a)).dot(n) < 0
    for (const p of turned ? [a, c, b] : [a, b, c]) {
      pos.push(...p.toArray())
      normal.push(...n.toArray())
    }
  }
  const sides = quality.small ? 12 : 24
  for (const axis of [0, 1, 2] as const) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3]
    const place = (a: number, b: number, c: number) => new THREE.Vector3().setComponent(u, a).setComponent(v, b).setComponent(axis, c)
    for (const out of [-1, 1]) {
      const face = out > 0 ? size[axis] : 0
      const n = place(0, 0, out)
      const shape = new THREE.Shape([[0, 0], [size[u], 0], [size[u], size[v]], [0, size[v]]].map(([a, b]) => new THREE.Vector2(a, b)))
      for (const p of pockets.filter((q) => q.axis === axis && (q.out === out || q.through))) {
        const ring = Array.from({ length: sides }, (_, i) => new THREE.Vector2(p.at[u] + p.radius * Math.cos((i * 2 * Math.PI) / sides), p.at[v] + p.radius * Math.sin((i * 2 * Math.PI) / sides)))
        shape.holes.push(new THREE.Path([...ring].reverse()))
        // un trou qui traverse n'a qu'une paroi, dessinée depuis son côté
        if (p.out !== out) continue
        const floor = p.through ? size[axis] - face : face - out * p.depth
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % sides]
          const inward = place(p.at[u] - (a.x + b.x) / 2, p.at[v] - (a.y + b.y) / 2, 0).normalize()
          tri(place(a.x, a.y, face), place(b.x, b.y, face), place(b.x, b.y, floor), inward)
          tri(place(a.x, a.y, face), place(b.x, b.y, floor), place(a.x, a.y, floor), inward)
          if (!p.through) tri(place(p.at[u], p.at[v], floor), place(a.x, a.y, floor), place(b.x, b.y, floor), n)
        })
      }
      const flat = new THREE.ShapeGeometry(shape).toNonIndexed().attributes.position
      const at = (i: number) => place(flat.getX(i), flat.getY(i), face)
      for (let i = 0; i < flat.count; i += 3) tri(at(i), at(i + 1), at(i + 2), n)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2))
  return g
}
/** Boîte extrudée le long de z, avec ses arêtes noires ; `grooves` : rainures de dessus. */
export const block = (from: P3, to: P3, m: THREE.Material, grooves: { at: number[]; width: number; depth: number } | null = null, pockets: Pocket[] = []) => {
  const [w, h, d] = to.map((v, i) => v - from[i])
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, h)]
  for (const g of [...(grooves?.at ?? [])].sort((a, b) => b - a)) {
    const [a, b, y] = [g + grooves!.width / 2 - from[0], g - grooves!.width / 2 - from[0], h - grooves!.depth]
    pts.push(new THREE.Vector2(a, h), new THREE.Vector2(a, y), new THREE.Vector2(b, y), new THREE.Vector2(b, h))
  }
  pts.push(new THREE.Vector2(0, h))
  const shape = new THREE.Shape(pts)
  const geometry = pockets.length ? drilled([w, h, d], pockets.map((p) => ({ ...p, at: p.at.map((v, k) => v - from[k]) as P3 }))) : new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false })
  // fil du bois dans la longueur, décalé d'une pièce à l'autre
  const [pos, normal, uv] = [geometry.attributes.position, geometry.attributes.normal, geometry.attributes.uv]
  const size = [w, h, d]
  const long = size.indexOf(Math.max(...size))
  for (let i = 0; i < pos.count; i++) {
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs)
    const facing = n.indexOf(Math.max(...n))
    const u = facing === long ? (long + 1) % 3 : long
    const v = [0, 1, 2].find((a) => a !== facing && a !== u)!
    uv.setXY(i, pos.getComponent(i, u) / 4 + from[0], pos.getComponent(i, v) + from[2])
  }
  const mesh = new THREE.Mesh(geometry, m)
  mesh.position.set(...from)
  inkEdges(mesh, shape, d, 1)
  return mesh
}
/** Panneau à plat : dessus au fil du bois, plis visibles sur la tranche. */
export const board = (from: P3, to: P3) => {
  const [w, t, d] = to.map((v, i) => v - from[i])
  const shape = new THREE.Shape([[0, 0], [w, 0], [w, d], [0, d]].map(([x, y]) => new THREE.Vector2(x, y)))
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false }), plywood(t))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(from[0], from[1], to[2])
  inkEdges(mesh, shape, t, 1)
  return mesh
}
/** Le repère d'un chevron ; `others` : les bois posés contre lui. Il est écrit au milieu de sa plus grande partie libre, sur ses côtés ; couvert d'un bout à l'autre, sur ses deux bouts. */
const inks = new Map<string, THREE.Material>()
export const letters = (p: { mark: string; from: P3; to: P3 }, others: { from: P3; to: P3 }[]): THREE.Mesh[] => {
  let ink = inks.get(p.mark)
  if (!ink) {
    const map = canvasTexture(128, 128, (c) => {
      c.fillStyle = '#14202c'
      c.font = `700 ${p.mark.length > 2 ? 58 : 82}px system-ui, sans-serif`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(p.mark, 64, 70)
    })
    inks.set(p.mark, (ink = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })))
  }
  const size = p.to.map((v, i) => v - p.from[i])
  const long = size.indexOf(Math.max(...size))
  const taken = others.map((q) => [q.from[long], q.to[long]])
  const stops = [[p.from[long], p.from[long]], ...taken.sort((a, b) => a[0] - b[0]), [p.to[long], p.to[long]]]
  let [best, end] = [[0, 0], -Infinity]
  for (const [a, b] of stops) {
    if (end > -Infinity && a - end > best[1] - best[0]) best = [end, a]
    end = Math.max(end, b)
  }
  const at = p.from.map((v, i) => (v + p.to[i]) / 2)
  const covered = best[1] - best[0] < 1
  if (!covered) at[long] = (best[0] + best[1]) / 2
  return ([0, 2] as const).filter((k) => (k === long) === covered).flatMap((k) =>
    [-1, 1].map((dir) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), ink)
      mesh.position.set(at[0], at[1], at[2])
      mesh.position.setComponent(k, (dir > 0 ? p.to[k] : p.from[k]) + dir * 0.2)
      mesh.rotation.y = k === 0 ? (dir * Math.PI) / 2 : dir > 0 ? 0 : Math.PI
      return mesh
    }),
  )
}
