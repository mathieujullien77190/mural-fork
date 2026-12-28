import * as THREE from 'three'
import type { Plate } from './calc/plates.ts'

/** Forme d'une planche, son orientation et sa place ; `smallest` : trous plus petits oubliés. */
export const plankShape = (p: Plate, smallest = 0) => {
  // z et v du plan changent de signe pour garder un repère direct
  const s = p.plane === 'xy' ? [1, 1] : p.plane === 'zy' ? [-1, 1] : [1, -1]
  const line = (pts: readonly (readonly number[])[]) => pts.map(([u, v]) => new THREE.Vector2(u * s[0], v * s[1]))
  const points = line(p.outline)
  const shape = new THREE.Shape(THREE.ShapeUtils.isClockWise(points) ? points.reverse() : points)
  shape.holes = [...p.slots.map((h) => new THREE.Path(line(h))), ...p.round.filter(([, , r]) => r >= smallest).map(([u, v, r]) => new THREE.Path().absarc(u * s[0], v * s[1], r, 0, 2 * Math.PI, true))]
  const turn = new THREE.Matrix4()
  if (p.plane === 'zy') turn.makeRotationY(Math.PI / 2)
  if (p.plane === 'xz') turn.makeRotationX(-Math.PI / 2)
  const off: [number, number, number] = p.plane === 'xy' ? [0, 0, p.from] : p.plane === 'zy' ? [p.from, 0, 0] : [0, p.from, 0]
  return { shape, turn, off }
}
