import * as THREE from 'three'
import { CONTACT, type End, type Vec } from '../hardware/wiring.ts'
import { RoundedLine } from './line.ts'
import { material } from './materials.ts'
import { quality } from './quality.ts'

/** Tube qui suit des points, coins arrondis. */
export const tube = (way: Vec[], r: number, bend = 14): THREE.TubeGeometry => {
  const path = new RoundedLine(way.map((v) => new THREE.Vector3(...v)), bend)
  return new THREE.TubeGeometry(path, path.pts.length - 1, r, quality.small ? 6 : 12)
}
/** Fil d'un seul tenant, par des points déjà rapprochés (`rounded`, `bundle`). */
export const strand = (pts: readonly Vec[], r: number, sides = 8): THREE.TubeGeometry => {
  const path = new RoundedLine([new THREE.Vector3(...pts[0]), new THREE.Vector3(...pts[pts.length - 1])], 0)
  path.pts.splice(0, 2, ...pts.map((v) => new THREE.Vector3(...v)))
  return new THREE.TubeGeometry(path, pts.length - 1, r, quality.small ? Math.ceil(sides / 2) + 1 : sides)
}
const box = (w: number, h: number, d: number, matter: string, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(matter))
  m.position.set(x, y, z)
  return m
}
/** Le corps d'une fiche, sans ses fils. */
export const plugBody = ({ plug }: End): THREE.Mesh => box(...plug.size, 'plastique-blanc', ...plug.at)
/** Une fiche et ses fils nus, jusqu'à la gaine. */
export const wireEnd = (end: End): THREE.Group => {
  const g = new THREE.Group()
  const { pins, matters, out, grip } = end
  g.add(plugBody(end))
  pins.forEach((pin, i) => g.add(new THREE.Mesh(tube([pin, [pin[0] + out[0] * 5, pin[1] + out[1] * 5, pin[2] + out[2] * 5], grip], 0.6, 5), material(matters[i]))))
  return g
}
/** Contact de fin de course : circuit à deux oreilles le long de x, prise vers -y, lame vers z. */
export const limitSwitch = (): THREE.Group => {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  s.absarc(-10, 0, 3.5, Math.PI / 2, 1.5 * Math.PI, false).lineTo(-6.5, -3.5).lineTo(-6.5, -14.5).lineTo(6.5, -14.5).lineTo(6.5, -3.5).absarc(10, 0, 3.5, -Math.PI / 2, Math.PI / 2, false)
  s.holes = [-1, 1].map((k) => new THREE.Path().absarc(k * CONTACT.holes, 0, 1.5, 0, 2 * Math.PI, true))
  g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false, curveSegments: 16 }), material('plastique-noir')))
  // lame percée d'une fente, bout roulé ; corps noir sur une base blanche ; prise noire
  const blade = new THREE.Group()
  blade.add(box(8, 1.2, 0.4, 'acier', -1.5, 1.4, 0), box(8, 1.2, 0.4, 'acier', -1.5, -1.4, 0), box(3, 4, 0.4, 'acier', 4, 0, 0))
  const curl = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 4, 16, 1, true, -Math.PI / 2, Math.PI), material('acier'))
  curl.position.set(5.2, 0, 0)
  blade.add(curl)
  blade.rotation.y = -0.2
  blade.position.set(0, 0, CONTACT.high - 2.4)
  g.add(box(12.8, 5.8, 2.6, 'plastique-blanc', 0, 0, 2.9), box(12.8, 5.8, 3.9, 'plastique-noir', 0, 0, 6.15), box(1.4, 1.5, 1.2, 'plastique-rouge', -2, 0, 8.7), blade, box(9.8, 6, 5.8, 'plastique-noir', 0, -11.5, 4.5))
  return g
}
