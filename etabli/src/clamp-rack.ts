import * as THREE from 'three'
import { block, hexagon, inkEdges } from '#lib/three'
import { CLAMPS, clampHung, clampRack } from './calc/clamp-rack.ts'
import { PANEL, type Layout } from './calc/layout.ts'
import { rackSpot } from './calc/wood-rack.ts'
import { createClamp } from './outrigger.ts'
import { createScrews } from './screws.ts'

/** Le râtelier à serre-joints, contre le mur du fond. `put` : celui de `machine.ts`. */
export const createClampRack = (l: Layout, pine: THREE.Material, fibre: THREE.Material, steel: THREE.Material, put: (part: string, key: string, label: string, o: THREE.Object3D, parent?: THREE.Object3D, note?: string) => void): THREE.Group => {
  const { batten, shelf, halves, slots, anchors, screws, wall, long } = clampRack(l)
  const spot = rackSpot(l)
  const group = new THREE.Group()
  group.position.set(spot.x, spot.y, spot.z)
  group.rotation.y = Math.PI
  put('râtelier', 'râtelier-chevron', `${batten.mark} · ${batten.name} : ${long} mm`, block(batten.from, batten.to, pine), group)
  // la planche, ses fentes ouvertes devant
  const { wide, back } = CLAMPS.slot
  const [near, far, deep] = [shelf.from[0], wall, wall - back]
  halves.forEach(({ from, to }, i) => {
    const shape = new THREE.Shape()
    shape.moveTo(far, from[2]).lineTo(near, from[2])
    for (const z of slots.filter((v) => v > from[2] && v < to[2])) shape.lineTo(near, z - wide / 2).lineTo(deep, z - wide / 2).lineTo(deep, z + wide / 2).lineTo(near, z + wide / 2)
    shape.lineTo(near, to[2]).lineTo(far, to[2]).closePath()
    const board = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: PANEL, bevelEnabled: false }), fibre)
    inkEdges(board, shape, PANEL, 1)
    board.rotation.x = Math.PI / 2
    board.position.y = to[1]
    put('râtelier', `râtelier-planche-${i}`, `${shelf.name} : ${to[2] - from[2]} × ${CLAMPS.deep} mm`, board, group)
  })
  put('vis', 'râtelier-vis', `Râtelier à serre-joints : vis à bois 4 × 40, avec de la colle : ${screws.length}`, createScrews(screws), group)
  anchors.forEach((at, i) => {
    const head = new THREE.Mesh(hexagon(13, 6), steel)
    head.rotation.z = Math.PI / 2
    head.position.set(...at)
    put('range-mur', `râtelier-mur-${i}`, 'Râtelier à serre-joints : fixation au mur, à choisir selon le mur', head, group)
  })
  return group
}
/** Les serre-joints rangés, un objet chacun, dans le repère de l'établi. */
export const createHungClamps = (l: Layout): THREE.Group[] => Array.from({ length: CLAMPS.count }, (_, i) => {
  const { at, turn, top, low } = clampHung(l, i)
  const o = new THREE.Group().add(...Object.values(createClamp(0, top, low)))
  o.position.set(...at)
  o.rotation.y = turn
  return o
})
