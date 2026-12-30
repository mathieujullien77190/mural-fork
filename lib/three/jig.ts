import * as THREE from 'three'
import { EASE, partsOf, PLY, TAIL, TEXT, type JigShape, type JigWords, type Point, type Shape } from '../jigs/index.ts'
import { inkEdges } from './edges.ts'
import { canvasTexture } from './materials.ts'
import { plywood } from './timber.ts'

const flat = (line: Point[]) => line.map(([x, y]) => new THREE.Vector2(x, y))
const sheet = (s: Shape) => {
  const shape = new THREE.Shape(flat(s.outline))
  shape.holes = s.holes.map((h) => new THREE.Path(flat(h)))
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: PLY, bevelEnabled: false, curveSegments: 8 }), plywood(PLY))
  inkEdges(mesh, shape, PLY, 8)
  return mesh
}
/** Le texte gravé d'un flanc ou du dos. */
const engraved = (lines: string[], w = 46) => {
  const h = lines.length * (TEXT + 1) + 1
  const map = canvasTexture(w * 8, h * 8, (c) => {
    c.fillStyle = '#4a2408'
    c.font = `600 ${TEXT * 8}px system-ui, sans-serif`
    c.textAlign = 'center'
    lines.forEach((line, i) => c.fillText(line, w * 4, (TEXT + i * (TEXT + 1)) * 8))
  })
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false }))
}
/** Gabarit de perçage monté, debout sur ses flancs, le dos dessus. Origine : le fond, au ras du dos ; `rise` : à quelle hauteur le poser. */
export const createJig = (j: JigShape, words: JigWords): { object: THREE.Group; rise: number } => {
  const s = partsOf(j)
  const o = new THREE.Group()
  // x le long du chevron, y vers le bas depuis le dos, z en travers
  const [front, rear, back] = [s.front, s.rear, s.back].map(sheet)
  front.position.z = -PLY
  rear.position.z = j.between + EASE
  back.rotation.x = Math.PI / 2 // le travers du dos passe sur z
  o.add(front, rear, back)
  if (s.base) {
    const base = sheet(s.base)
    base.rotation.x = Math.PI / 2
    base.position.y = j.cover + EASE + PLY
    o.add(base)
  }
  if (s.stop) {
    const stop = sheet(s.stop)
    stop.rotation.y = -Math.PI / 2 // le travers du fond aussi
    o.add(stop)
  }
  for (const k of ['front', 'rear'] as const) {
    const { lines, at } = words[k]
    const label = engraved(lines)
    label.position.set(at[0], at[1], k === 'front' ? -PLY - 0.15 : j.between + EASE + PLY + 0.15)
    // l'objet est retourné ensuite : le texte se lit de dehors, à l'endroit
    label.rotation.x = Math.PI
    if (k === 'rear') label.rotation.y = Math.PI
    o.add(label)
  }
  // sur le dos : les repères des chevrons, comme sur le plan de découpe
  const tail = j.middle ? 0 : TAIL
  const marks = engraved([j.name.toUpperCase(), ...words.back], j.length + tail - 2)
  marks.position.set((j.length - tail) / 2, -PLY - 0.15, (j.between + EASE) / 2)
  marks.rotation.x = Math.PI / 2
  o.add(marks)
  o.rotation.x = Math.PI
  return { object: o, rise: j.cover + (j.middle ? EASE + PLY : 0) + 0.1 }
}

// aussi fin qu'une arête (`inkEdges`), à la demande de l'utilisateur ; un peu moins transparent, pour rester lisible
export const RED = new THREE.LineBasicMaterial({ color: 0xc02a1d, transparent: true, opacity: 0.5, depthWrite: false })
/** Trait de crayon tout autour d'un chevron, à plat sur ses faces ; dessiné autour du milieu de la boîte. */
export const redLine = (a: readonly number[], b: readonly number[], axis: 0 | 1 | 2) => {
  const [u, v] = [0, 1, 2].filter((k) => k !== axis)
  const half = b.map((e, k) => Math.abs(e - a[k]) / 2)
  const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => {
    const c = new THREE.Vector3()
    c.setComponent(u, p * half[u])
    c.setComponent(v, q * half[v])
    return c
  })
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), RED)
}
