import * as THREE from 'three'
import { LASER } from './calc/layout.ts'
import { box, collect, paint, rod, type Chunk, type XYZ } from './shapes.ts'

const M = { white: paint(0xeceeef, 0.5), rim: paint(0x9da3a8, 0.35, 0.6), black: paint(0x232528, 0.6), green: paint(0x2fa84f, 0.4), red: paint(0xc02a1d), grid: paint(0x4a4f54, 0.6, 0.4) }
const glass = Object.assign(paint(0x2b8a45, 0.15), { transparent: true, opacity: 0.45, depthWrite: false })

/** Anneau ou plaque aux coins ronds, à plat, de la hauteur `y0` à `y1`. `wall` : largeur de l'anneau, plein sans elle. */
const tray = (m: THREE.Material, w: number, d: number, r: number, y0: number, y1: number, wall = 0) => {
  const outline = <T extends THREE.Path>(s: T, a: number, b: number, k: number): T => {
    s.moveTo(-a + k, -b)
    s.lineTo(a - k, -b).absarc(a - k, -b + k, k, -Math.PI / 2, 0, false)
    s.lineTo(a, b - k).absarc(a - k, b - k, k, 0, Math.PI / 2, false)
    s.lineTo(-a + k, b).absarc(-a + k, b - k, k, Math.PI / 2, Math.PI, false)
    s.lineTo(-a, -b + k).absarc(-a + k, -b + k, k, Math.PI, 1.5 * Math.PI, false)
    return s
  }
  const shape = outline(new THREE.Shape(), w / 2, d / 2, r)
  if (wall) shape.holes.push(outline(new THREE.Path(), w / 2 - wall, d / 2 - wall, Math.max(4, r - wall)))
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 8 }), m)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = y0
  return mesh
}

/** Son laser, Sculpfun E1 Pro 21 W, d'après les photos de la fiche. Origine : sur la table, au milieu ; devant vers soi. Largeur, profondeur et hauteur mesurées, le reste estimé ; sans son tuyau de fumée, à la demande de l'utilisateur. */
export const createLaser = (): Chunk[] => {
  const { out, add } = collect('Laser')
  const { width: w, depth: d, height: h } = LASER
  const lid = h - 28
  add('pieds', ...[-1, 1].flatMap((x) => [-1, 1].map((z) => rod(M.black, 14, [x * (w / 2 - 50), 0, z * (d / 2 - 50)], [x * (w / 2 - 50), 8, z * (d / 2 - 50)]))))
  add('caisse', tray(M.white, w, d, 45, 8, lid, 12), tray(M.black, w - 24, d - 24, 33, 8, 14))
  add('plateau alvéolé', ...Array.from({ length: 10 }, (_, k) => box(M.grid, [-210 + k * 46, 30, -170], [-206 + k * 46, 40, 170])), box(M.black, [-214, 24, -174], [212, 30, 174]))
  add('tête et portique', box(M.rim, [-w / 2 + 30, 120, -12], [w / 2 - 30, 138, 12]), box(M.rim, [-110, 70, 12], [-30, 140, 48]), box(M.green, [-104, 52, 48], [-36, 100, 51]))
  add('capot', tray(M.rim, w, d, 45, lid, h, 34), tray(glass, w - 68, d - 68, 14, lid + 10, lid + 14), box(M.black, [-24, lid + 14, -d / 2 + 34], [24, h + 2, -d / 2 + 130]))
  const stop: XYZ = [w / 2, 95, d / 2 - 90]
  add('arrêt d’urgence', rod(M.red, 14, stop, [stop[0] + 16, stop[1], stop[2]]))
  return out
}
