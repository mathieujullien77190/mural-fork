import * as THREE from 'three'
import type { Panel, Point } from './calc/wood.ts'

/** Extrait un groupe (0 = faces, 1 = tranche) d'une géométrie extrudée. */
const slice = (geo: THREE.BufferGeometry, index: number): THREE.BufferGeometry => {
  const g = geo.groups[index]
  const out = new THREE.BufferGeometry()
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const a = attr as THREE.BufferAttribute
    out.setAttribute(name, new THREE.BufferAttribute((a.array as Float32Array).slice(g.start * a.itemSize, (g.start + g.count) * a.itemSize), a.itemSize))
  }
  return out
}

/** Pièce extrudée, posée à sa place : [faces, tranche]. Contour u → droite, v → bas ; `position` = centre de sa boîte. */
export const panelGeometry = (p: Panel, i: number): [THREE.BufferGeometry, THREE.BufferGeometry] => {
  const us = p.outer.map((q) => q[0])
  const vs = p.outer.map((q) => q[1])
  const cx = (Math.min(...us) + Math.max(...us)) / 2
  const cy = (Math.min(...vs) + Math.max(...vs)) / 2
  const pts = (r: Point[]) => r.map(([u, v]) => new THREE.Vector2(u - cx, cy - v))
  const shape = new THREE.Shape(pts(p.outer))
  shape.holes = p.holes.map((h) => new THREE.Path(pts(h)))
  const geo = new THREE.ExtrudeGeometry(shape, { depth: p.thickness, bevelEnabled: false })
  geo.translate(0, 0, -p.thickness / 2)
  const [rx, ry, rz] = (p.rotation ?? [0, 0, 0]).map(THREE.MathUtils.degToRad)
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p.position), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)))
  const face = slice(geo, 0)
  const edge = slice(geo, 1)
  // chaque pièce prend le bois à un autre endroit de la feuille
  const uv = face.attributes.uv as THREE.BufferAttribute
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + i * 37.7, uv.getY(k) + i * 53.3)
  geo.dispose()
  return [face, edge]
}
