import * as THREE from 'three'
import { CONTACT, type End, type Vec } from '../hardware/wiring.ts'
import { RoundedLine } from './line.ts'
import { material } from './materials.ts'

/** Tube qui suit des points, coins arrondis. */
export const tube = (way: Vec[], r: number, bend = 14): THREE.TubeGeometry => {
  const path = new RoundedLine(way.map((v) => new THREE.Vector3(...v)), bend)
  return new THREE.TubeGeometry(path, path.pts.length - 1, r, 12)
}
/** Fils nus torsadés ensemble le long de points, dans un rayon `r` : un tube par fil. Ils se rejoignent aux deux bouts. */
export const strands = (way: Vec[], count: number, r: number, bend = 14): THREE.TubeGeometry[] => {
  const line = new RoundedLine(way.map((v) => new THREE.Vector3(...v)), bend).pts
  const pts = line.flatMap((p, i) => {
    if (!i) return [p]
    const n = Math.max(1, Math.ceil(p.distanceTo(line[i - 1]) / 5))
    return Array.from({ length: n }, (_, k) => line[i - 1].clone().lerp(p, (k + 1) / n))
  })
  // fils qui se touchent, dans le cercle de rayon `r`
  const s = Math.sin(Math.PI / count)
  const wire = (r * s) / (1 + s)
  const far = pts.map(() => 0)
  for (let i = 1; i < pts.length; i++) far[i] = far[i - 1] + pts[i].distanceTo(pts[i - 1])
  const total = far[far.length - 1]
  // repère porté de point en point : pas de vrille parasite dans les virages
  const side = new THREE.Vector3()
  const frames = pts.map((_, i) => {
    const along = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize()
    if (!i) side.set(Math.abs(along.x) < 0.9 ? 1 : 0, Math.abs(along.x) < 0.9 ? 0 : 1, 0)
    side.addScaledVector(along, -side.dot(along)).normalize()
    return [side.clone(), along.clone().cross(side)]
  })
  return Array.from({ length: count }, (_, k) => {
    const path = new RoundedLine([pts[0], pts[pts.length - 1]], 0)
    path.pts.splice(0, 2, ...pts.map((p, i) => {
      const a = (k / count + far[i] / 45) * 2 * Math.PI
      const out = (r - wire) * Math.min(1, far[i] / 8, (total - far[i]) / 8)
      return p.clone().addScaledVector(frames[i][0], out * Math.cos(a)).addScaledVector(frames[i][1], out * Math.sin(a))
    }))
    return new THREE.TubeGeometry(path, path.pts.length - 1, wire, 7)
  })
}
const box = (w: number, h: number, d: number, matter: string, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(matter))
  m.position.set(x, y, z)
  return m
}
/** Une fiche et ses fils nus, jusqu'à la gaine. */
export const wireEnd = ({ pins, matters, out, grip, plug }: End): THREE.Group => {
  const g = new THREE.Group()
  g.add(box(...plug.size, 'plastique-blanc', ...plug.at))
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
  const blade = box(13, 4, 0.4, 'acier', 0, 0, CONTACT.high - 2.4)
  blade.rotation.y = -0.2
  g.add(box(12.8, 5.8, 6.5, 'plastique-noir', 0, 0, 4.85), box(1.4, 2.6, 1.2, 'plastique-rouge', -2, 0, 8.7), blade, box(9.8, 6, 5.8, 'plastique-blanc', 0, -11.5, 4.5))
  return g
}
