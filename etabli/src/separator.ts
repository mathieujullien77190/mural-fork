import * as THREE from 'three'
import { inkEdges, plywood, quality } from '#lib/three'
import type { Layout } from './calc/layout.ts'
import { SLEEVE } from './calc/hoses.ts'
import { discArcs, HOOP, separatorBox, STUB, SWIRL, WING } from './calc/separator.ts'
import { paint, pipe, rod, type XYZ } from './shapes.ts'

const M = { steel: paint(0xb4b9be, 0.35, 0.8), tape: paint(0xe9dfae, 0.6), pvc: paint(0x8d9297, 0.5) }

/** Une vis papillon et sa rondelle, tête devant. Origine : sur la face de la plaque, dans l'axe ; estimée. */
export const createWing = (): THREE.Group => {
  const r = WING.size / 2
  const o = new THREE.Group().add(rod(M.steel, 9, [0, 0, 0], [0, 0, 1.6]), rod(M.steel, r, [0, 0, 1.6 - WING.long], [0, 0, 2]), rod(M.steel, 6, [0, 0, 1.6], [0, 0, 9], 4.5))
  for (const k of [-1, 1]) {
    const blade = new THREE.Shape([[3, 3], [9, 4], [15, 9], [16, 14], [13, WING.head], [9, 15], [4, 9]].map(([a, b]) => new THREE.Vector2(k * a, b)))
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(blade, { depth: 2.4, bevelEnabled: false }), M.steel)
    mesh.rotation.x = Math.PI / 2
    mesh.position.y = 1.2
    o.add(mesh)
  }
  return o
}
/** Un écrou à griffes : sa plaque derrière le bois, son fût dedans. Origine : derrière la traverse, dans l'axe. */
export const createClaw = (): THREE.Group => new THREE.Group().add(rod(M.steel, 9.5, [0, 0, -1.3], [0, 0, 0]), rod(M.steel, WING.nut / 2, [0, 0, 0], [0, 0, 9]))
/** Ce qui tient au couvercle : anneau, déflecteur fendu, coudes. Les parois et le couvercle sont dessinés avec les autres planches. */
export const createSwirl = (l: Layout): { key: string; label: string; object: THREE.Object3D }[] => {
  const { under, floor, middle: [x, z], lid } = separatorBox(l)
  const { radius, slot, gap, plate: thick, ring, inlet, elbow } = SWIRL
  const [top, sides] = [lid.to[1], quality.small ? 24 : 64]
  // fente au bord, qui commence juste après l'arrivée et suit l'air, coupée en deux par la languette
  const disc = new THREE.Shape()
  for (const [long, a, b] of discArcs(radius)) disc.absarc(0, 0, long, (a * Math.PI) / 180, (b * Math.PI) / 180, false)
  disc.closePath()
  // deux disques de contreplaqué de 3 mm collés, à la demande de l'utilisateur
  const plate = new THREE.Group()
  for (const n of [0, 1]) {
    const layer = new THREE.Mesh(new THREE.ExtrudeGeometry(disc, { depth: thick / 2, bevelEnabled: false, curveSegments: sides }), plywood(thick / 2))
    inkEdges(layer, disc, thick / 2, sides)
    layer.rotation.x = -Math.PI / 2
    layer.position.set(x, floor + (n * thick) / 2, z)
    plate.add(layer)
  }
  // la plaque percée, collée sous le couvercle, puis le tour plié dedans, à l'idée de l'utilisateur
  const [half, deep] = HOOP.plate.map((v) => v / 2)
  const flat = new THREE.Shape([[-half, -deep], [half, -deep], [half, deep], [-half, deep]].map(([a, b]) => new THREE.Vector2(a, b)))
  flat.holes.push(new THREE.Path().absarc(0, 0, radius + HOOP.ease, 0, 2 * Math.PI, true))
  const laid = (shape: THREE.Shape, thickness: number, y: number, m: THREE.Material | THREE.Material[]) => {
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: sides }), m)
    inkEdges(mesh, shape, thickness, sides)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, y, z)
    return mesh
  }
  /** Un morceau d'anneau, entre deux angles. Plié : on voit la face du bois, pas ses couches, à la demande de l'utilisateur. */
  const arc = (inner: number, outer: number, a: number, b: number) => {
    const shape = new THREE.Shape()
    shape.absarc(0, 0, outer, a, b, false)
    shape.absarc(0, 0, inner, b, a, true)
    shape.closePath()
    return shape
  }
  const angles = HOOP.joints.map((v) => (v * Math.PI) / 180)
  const board = laid(flat, ring, under - ring, plywood(ring))
  const ringed = new THREE.Group().add(
    ...angles.map((a) => laid(arc(radius - ring, radius, a, a + (2 * Math.PI) / HOOP.pieces), gap, under - gap, plywood(ring)[0])),
  )
  // le scotch, dehors sur chaque raccord, à la demande de l'utilisateur ; plus épais qu'en vrai, pour le voir
  const tape = HOOP.tape / 2 / radius
  const taped = new THREE.Group().add(...angles.map((a) => laid(arc(radius, radius + 0.6, a - tape, a + tape), gap - ring - 1, under - gap + 0.5, M.tape)))
  // un coude : du dessus du couvercle vers la droite
  const bend = (at: number) => {
    const points: XYZ[] = [[x, top - 2, at], [x, top + elbow.up - 24, at], [x + 7, top + elbow.up - 7, at], [x + 24, top + elbow.up, at], [x + elbow.reach, top + elbow.up, at]]
    return pipe(M.pvc, elbow.radius, points)
  }
  // un bout de tube dans le coude : le tuyau s'y débranche
  const stub = (at: number) => {
    const { radius: out, inside } = SLEEVE
    const o = new THREE.Mesh(new THREE.LatheGeometry([[inside, 0], [out, 0], [out, STUB.out], [inside, STUB.out], [inside, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 32).rotateZ(-Math.PI / 2), M.pvc)
    o.position.set(x + elbow.reach, top + elbow.up, at)
    return o
  }
  const back = z - inlet
  return [
    { key: 'déflecteur', label: `Déflecteur, deux disques de contreplaqué de 3 mm collés, rond de ${2 * radius} mm, collé sous le tour, fendu au bord sur ${slot.wide} mm : les copeaux tombent par là`, object: plate },
    { key: 'plaque', label: `Anneau : plaque de contreplaqué de 3 mm percée d’un rond de ${2 * radius} mm, collée sous le couvercle`, object: board },
    { key: 'anneau', label: `Anneau : tour en contreplaqué de 3 mm plié, ${gap} mm de haut, en ${HOOP.pieces} morceaux`, object: ringed },
    { key: 'scotch', label: 'Scotch, dehors, sur les trois raccords du tour : l’air ne doit pas passer', object: taped },
    // sous le couvercle, un deuxième coude couche le jet le long de l'anneau
    { key: 'arrivée', label: 'Arrivée : deux coudes PVC de 50, un dessus, un dessous qui souffle le long de l’anneau', object: new THREE.Group().add(bend(back), stub(back), pipe(M.pvc, 25, [[x, top, back], [x, under - 20, back], [x - 7, under - 36, back], [x - 24, under - 42, back], [x - 50, under - 42, back]])) },
    { key: 'départ', label: 'Départ vers l’aspirateur : un coude PVC de 50, au milieu, son bout 3 cm sous le couvercle', object: new THREE.Group().add(bend(z), stub(z), rod(M.pvc, 25, [x, under - 30, z], [x, top, z])) },

  ]
}
