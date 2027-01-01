import * as THREE from 'three'
import { ROOM } from './calc/layout.ts'
import { paint, rod, slab, type Chunk } from './shapes.ts'

/**
 * Scie à bois et scie à métaux, à la demande de l'utilisateur, pendues par leur poignée au mur du fond, à gauche de l'établi, devant son bout. Formes et tailles courantes, supposées.
 * `hook` : hauteur des crochets, au-dessus des tables ; `wood`, `metal` : où pend chacune, en profondeur ; `out` : du mur à la lame.
 */
export const HAND_SAWS = { hook: 560, wood: 110, metal: 300, out: 14 }
const side = (points: [number, number][]) => new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)))
export const createHandSaws = (): Chunk[] => {
  const [steel, dark, wood, red] = [paint(0xb9bec3, 0.3, 0.7), paint(0x26282b), paint(0xb07a45), paint(0xb8322a)]
  const wall = -ROOM.wall
  const x = wall + HAND_SAWS.out
  const hang = (z: number, ...list: THREE.Object3D[]) => {
    const g = new THREE.Group().add(...list)
    g.position.set(x, HAND_SAWS.hook, z)
    return g
  }
  const hook = (z: number) => hang(z, rod(steel, 3, [-HAND_SAWS.out, 0, 0], [20, 0, 0]), rod(steel, 3, [20, 0, 0], [20, 12, 0]))
  // à dos : sa poignée percée en haut, la lame en bas, ses dents vers l'avant
  const grip = side([[-45, -90], [45, -90], [50, -20], [30, 14], [-30, 14], [-50, -20]])
  grip.holes.push(new THREE.Path([[-22, -62], [22, -62], [26, -22], [14, 3.5], [-14, 3.5], [-26, -22]].map(([z, y]) => new THREE.Vector2(z, y))))
  const back = hang(HAND_SAWS.wood, slab(wood, grip, -10, 10), slab(steel, side([[-45, -440], [30, -440], [45, -90], [-45, -90]]), -0.6, 0.6), slab(dark, side([[-51, -440], [-45, -440], [-45, -90], [-51, -90]]), -4, 4))
  // à métaux : l'arc derrière, la lame tendue devant
  const pistol = side([[-35, -110], [45, -110], [45, -20], [25, 14], [-25, 14], [-35, -20]])
  pistol.holes.push(new THREE.Path([[-14, -88], [24, -88], [24, -24], [12, 3.5], [-12, 3.5], [-14, -24]].map(([z, y]) => new THREE.Vector2(z, y))))
  const arch = side([[-60, -110], [45, -110], [45, -124], [-46, -124], [-46, -416], [45, -416], [45, -430], [-60, -430]])
  const hack = hang(HAND_SAWS.metal, slab(red, pistol, -10, 10), slab(dark, arch, -5, 5), slab(steel, side([[32, -416], [44, -416], [44, -124], [32, -124]]), -0.5, 0.5))
  return [
    { what: 'Scie à bois à dos, 35 cm', object: back },
    { what: 'Scie à métaux, 30 cm', object: hack },
    { what: 'Scies à main : crochets, fixation au mur', object: new THREE.Group().add(hook(HAND_SAWS.wood), hook(HAND_SAWS.metal)) },
  ]
}
