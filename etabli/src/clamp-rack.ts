import * as THREE from 'three'
import { block, hexagon, inkEdges, plywood } from '#lib/three'
import { barOf, CLAMPS, PRESSES, clampHung, clampPlates, clampRack, HUNG, longLevel, SHELF_THICK } from './calc/clamp-rack.ts'
import { type Layout } from './calc/layout.ts'
import { rackSpot } from './calc/wood-rack.ts'
import { createClamp } from './outrigger.ts'
import { box, paint, rod } from './shapes.ts'
import { PLY } from '#lib/jigs'
import { createScrews } from './screws.ts'

/** Une petite presse en C, pincée sur un bord. Origine : le dessus de ce bord ; la planche part vers x. */
const createPress = (): THREE.Group => {
  const { open, throat } = PRESSES
  const [blue, dark] = [paint(0x2f5f9e), paint(0x3a3d41, 0.4, 0.6)]
  const back = -12
  const low = 6 - open
  // le C : bras du haut sur la planche, dos devant elle, bras du bas où passe la vis
  const frame = new THREE.Shape([[throat - 12, 0], [throat - 12, 11], [back, 11], [back, low - 11], [throat - 12, low - 11], [throat - 12, low], [back + 9, low], [back + 9, 0]].map(([x, y]) => new THREE.Vector2(x, y)))
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: 11, bevelEnabled: false }).translate(0, 0, -5.5), blue)
  const x = throat - 21
  return new THREE.Group().add(body, rod(dark, 8, [x, -SHELF_THICK - 4, 0], [x, -SHELF_THICK, 0]), rod(dark, 4, [x, low - 45, 0], [x, -SHELF_THICK - 4, 0]), rod(dark, 2, [x, low - 41, -20], [x, low - 41, 20]))
}
/** Le râtelier à serre-joints, contre le mur du fond. `put` : celui de `machine.ts`. */
export const createClampRack = (l: Layout, pine: THREE.Material, steel: THREE.Material, put: (part: string, key: string, label: string, o: THREE.Object3D, parent?: THREE.Object3D, note?: string) => void): THREE.Group => {
  const { batten, shelf, anchors, screws, wall, long } = clampRack(l)
  const spot = rackSpot(l)
  const group = new THREE.Group()
  group.position.set(spot.x, spot.y, spot.z)
  group.rotation.y = Math.PI
  put('râtelier', 'râtelier-chevron', `${batten.mark} · ${batten.name} : ${long} mm`, block(batten.from, batten.to, pine), group)
  const { ledge } = clampRack(l)
  // les morceaux des deux épaisseurs, leurs fentes ouvertes devant
  clampPlates().forEach(({ what, layer, outer }, i) => {
    const under = what === 'râtelier' ? shelf : ledge.shelf
    const shape = new THREE.Shape(outer.map(([u, v]) => new THREE.Vector2(wall - v, (under.from[2] + under.to[2]) / 2 + u)))
    const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: PLY, bevelEnabled: false }), plywood(PLY))
    inkEdges(plate, shape, PLY, 1)
    plate.rotation.x = Math.PI / 2
    plate.position.y = under.from[1] + (layer + 1) * PLY
    const long = outer.at(-1)![0] - outer[0][0]
    put('râtelier', `${what === 'râtelier' ? 'râtelier' : 'presses'}-plaque-${i}`, `${what === 'râtelier' ? 'Râtelier à serre-joints' : 'Tablette des presses'} : plaque de 3 mm, ${layer ? 'dessus' : 'dessous'}, ${long} × ${what === 'râtelier' ? CLAMPS.deep : PRESSES.deep} mm`, plate, group)
  })
  // le niveau de 1,80 m, sur ses deux crochets
  const spirit = longLevel(l)
  const [blue, dark, green] = [paint(0x1f5fae, 0.5), paint(0x26282b), paint(0xb7e04a, 0.3)]
  const [x0, x1] = [spirit.from[0], spirit.to[0]]
  const [y0, y1] = [spirit.from[1], spirit.to[1]]
  const [z0, z1] = [spirit.from[2], spirit.to[2]]
  const vials = [z0 + 150, (z0 + z1) / 2, z1 - 150]
  put('niveau-long', 'niveau-long', 'Niveau de 1,80 m, section supposée', new THREE.Group().add(
    box(blue, [x0, y0, z0 + 8], [x1, y1, z1 - 8]), box(dark, [x0, y0, z0], [x1, y1, z0 + 8]), box(dark, [x0, y0, z1 - 8], [x1, y1, z1]),
    ...vials.map((z) => box(green, [x0 - 0.5, y0 + 20, z - 25], [x0, y1 - 20, z + 25])),
  ), group)
  put('range-mur', 'niveau-crochets', 'Niveau de 1,80 m : deux crochets, fixation au mur à choisir selon le mur', new THREE.Group().add(...spirit.hooks.flatMap(([x, y, z]) => [box(steel, [x0 - 6, y - 4, z - 10], [x, y, z + 10]), box(steel, [x0 - 6, y, z - 10], [x0 - 3, y + 18, z + 10])])), group)
  put('vis', 'râtelier-vis', `Râtelier à serre-joints : vis à bois 4 × 40, avec de la colle : ${screws.length}`, createScrews(screws), group)
  put('râtelier', 'presses-chevron', `${ledge.batten.mark} · ${ledge.batten.name} : ${PRESSES.long} mm`, block(ledge.batten.from, ledge.batten.to, pine), group)
  put('vis', 'presses-vis', `Tablette des presses : vis à bois 4 × 40, avec de la colle : ${ledge.screws.length}`, createScrews(ledge.screws), group)
  ledge.spots.forEach((at, i) => {
    const o = createPress()
    o.position.set(...at)
    put('râtelier', `presse-${i}`, 'Exemple : petite presse en C', o, group, 'Pour voir : sa forme et sa taille sont estimées.')
  })
  ;[...anchors, ...ledge.anchors].forEach((at, i) => {
    const head = new THREE.Mesh(hexagon(13, 6), steel)
    head.rotation.z = Math.PI / 2
    head.position.set(...at)
    put('range-mur', `râtelier-mur-${i}`, 'Râtelier à serre-joints : fixation au mur, à choisir selon le mur', head, group)
  })
  return group
}
/** Les serre-joints rangés, un objet chacun, dans le repère de l'établi. */
export const createHungClamps = (l: Layout): THREE.Group[] => HUNG.map((open, i) => {
  const { at, turn, top, low } = clampHung(l, i)
  const o = new THREE.Group().add(...Object.values(createClamp(0, top, low, open ? top + 30 - barOf(open) : undefined)))
  o.position.set(...at)
  o.rotation.y = turn
  return o
})
