import * as THREE from 'three'
import { fuse, hexagon, print, text } from '#lib/three'
import { ROUTER } from './calc/layout.ts'

// Affleureuse Metabo FM 500-6, d'après les photos de l'utilisateur.

/** Tranche : hauteur, demi-largeur, rayon des coins (égal à la demi-largeur : un cercle). */
type Ring = [y: number, half: number, corner: number]
const CORNER = 14
/** Corps dont la tranche passe du rond au carré arrondi. Une hauteur écrite deux fois fait une arête vive. */
const loft = (rings: Ring[]): THREE.BufferGeometry => {
  const [pos, index]: [number[], number[]] = [[], []]
  const n = 4 * (CORNER + 1)
  for (const [y, half, c] of rings)
    for (let q = 0; q < 4; q++)
      for (let i = 0; i <= CORNER; i++) {
        const a = ((q + i / CORNER) * Math.PI) / 2
        const [sx, sz] = [q === 0 || q === 3 ? 1 : -1, q < 2 ? 1 : -1]
        pos.push(sx * (half - c) + c * Math.cos(a), y, sz * (half - c) + c * Math.sin(a))
      }
  for (let r = 0; r + 1 < rings.length; r++) {
    if (rings[r][0] === rings[r + 1][0] && rings[r][1] === rings[r + 1][1]) continue
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [r * n + i, r * n + ((i + 1) % n), (r + 1) * n + i, (r + 1) * n + ((i + 1) % n)]
      index.push(a, b, c, b, d, c)
    }
  }
  const last = rings[rings.length - 1]
  pos.push(0, last[0], 0)
  // le bout a ses propres points : arête vive
  const base = pos.length / 3
  for (let i = 0; i < n; i++) pos.push(...pos.slice(((rings.length - 1) * n + i) * 3, ((rings.length - 1) * n + i) * 3 + 3))
  for (let i = 0; i < n; i++) index.push(base - 1, base + i, base + ((i + 1) % n))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** La tête en bas ; y = 0 : le bout de sa pince. Interrupteur vers z, câble de l'autre côté. */
export const createRouter = (M: Record<'steel' | 'brushed' | 'black' | 'mark' | 'red' | 'white', THREE.Material>): THREE.Group => {
  const green = new THREE.MeshStandardMaterial({ color: 0x12604a, roughness: 0.5, side: THREE.DoubleSide })
  const body = new THREE.Group()
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m)
    o.position.set(x, y, z)
    body.add(o)
    return o
  }
  const cylinder = (r: number, h: number, y: number, m: THREE.Material, sides = 40) => add(new THREE.CylinderGeometry(r, r, h, sides), m, 0, y, 0)
  const lathe = (pts: number[][], m: THREE.Material) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 72), m)
  const rim = -ROUTER.collet
  const [r, b] = [ROUTER.grip / 2, ROUTER.body / 2]
  const [step, shoulder, joint, end] = [rim - ROUTER.gripLength, rim - ROUTER.straight, rim - ROUTER.green, rim - ROUTER.length]

  // de haut en bas : bout gris fendu de la pince, écrou, axe fileté, bague à deux plats, rondelle
  const [nutTop, nutLow, low] = [-2, -13.5, -ROUTER.keys]
  const flats = ROUTER.colletNut / 2 / Math.cos(Math.PI / 6)
  lathe([[3.05, nutTop - 6], [3.05, -0.5], [3.6, 0], [5.6, 0], [6.2, -0.6], [6.2, nutTop]], M.steel)
  for (const a of [0, Math.PI / 2]) {
    const slit = add(new THREE.BoxGeometry(12.6, 1.9, 0.5), M.mark, 0, nutTop / 2 - 0.02, 0)
    slit.rotation.y = a
  }
  add(hexagon(ROUTER.colletNut, nutTop - nutLow), M.black, 0, nutLow, 0)
  const turns = 6
  const pitch = (nutLow - low) / turns
  lathe([[6.4, low], ...Array.from({ length: turns }, (_, i) => [[7.4, low + (i + 0.5) * pitch], [6.6, low + (i + 1) * pitch]]).flat()], M.black)
  const top = rim + ROUTER.hub.rise
  add(new THREE.CylinderGeometry(10, 10, low - top - 1, 40), M.brushed, 0, (low + top + 1) / 2, 0)
  for (const k of [-1, 1]) add(new THREE.BoxGeometry(11, low - top - 1, 1), M.brushed, 0, (low + top + 1) / 2, k * 9.2)
  cylinder(13.5, 1, top + 0.5, M.brushed)
  // bout du corps : anneau ouvert, moyeu plus haut que lui, six rayons en pente
  const { radius } = ROUTER.hub
  lathe([[r - 7, rim - 12], [r - 6, rim], [r - 1, rim], [r, rim - 1], [r, step], [r - 0.7, step - 1], [r - 0.7, shoulder]], green)
  cylinder(r - 6, 1, rim - 12, M.black)
  lathe([[8, top - 0.2], [radius - 1, top - 0.2], [radius, top - 1.2], [radius + 1, rim - 12]], green)
  const [from, to] = [radius - 1, r - 5]
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const drop = top - 4 - (rim - 3)
    const spoke = add(new THREE.BoxGeometry(Math.hypot(to - from, drop), 7, 3.4).rotateZ(-Math.atan2(drop, to - from)), green, ((from + to) / 2) * Math.cos(a), rim - 5 + drop / 2, -((from + to) / 2) * Math.sin(a))
    spoke.rotation.y = a
  }
  // crémaillère de la semelle : ses creux, et la règle à côté
  const side = (angle: number, w: number, h: number, y: number, m: THREE.Material, out = 0) => {
    const o = add(new THREE.BoxGeometry(w, h, 0.8), m, (r + out - 0.3) * Math.sin(angle), y, (r + out - 0.3) * Math.cos(angle))
    o.rotation.y = angle
  }
  for (let i = 0; i < 30; i++) side(0.55, 8, 1.3, rim - 4 - i * 2.5, M.mark)
  side(0.9, 9, 43, rim - 55, M.mark)
  for (let i = 0; i <= 38; i++) side(i % 5 ? 0.98 : 0.95, i % 5 ? 2 : 4, 0.3, rim - 36 - i, M.white, 0.2)

  // tête : du rond au carré arrondi, quatre nervures vissées
  add(loft([[shoulder + 1, r - 0.2, r - 0.2], [shoulder, r, r], [shoulder - 9, b, 21], [shoulder - 11, b, 20], [joint, b, 20], [joint, b - 1, 20]]), green)
  const out = b - 20 + 20 * Math.SQRT1_2
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const rib = add(new THREE.CylinderGeometry(4.6, 4.6, joint - shoulder + 14, 20).scale(1, -1, 1), green, x * (out - 2.2), (shoulder + joint) / 2 - 7, z * (out - 2.2))
      rib.geometry.scale(1, -1, 1)
      const head = shoulder - 14
      const screw = add(new THREE.CylinderGeometry(3.1, 3.1, 0.6, 20), M.brushed, x * (out - 2.2), head + 0.3, z * (out - 2.2))
      add(new THREE.CylinderGeometry(1.5, 1.5, 0.5, 6), M.mark, screw.position.x, head + 0.7, screw.position.z)
    }
  // bouchons des charbons
  for (const x of [-1, 1]) {
    add(new THREE.CylinderGeometry(12.5, 12.5, 1.2, 40).rotateZ(Math.PI / 2), green, x * b, rim - 116, 0)
    add(new THREE.CylinderGeometry(9.8, 9.8, 0.4, 40).rotateZ(Math.PI / 2), M.mark, x * (b + 0.6), rim - 116, 0)
    add(new THREE.CylinderGeometry(7, 7, 1, 32).rotateZ(Math.PI / 2), M.black, x * (b + 0.6), rim - 116, 0)
    add(new THREE.BoxGeometry(0.4, 1.2, 11), M.mark, x * (b + 1.1), rim - 116, 0)
    // cinq fentes d'air au bout du capot
    for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(5, 11, 3), M.mark, x * (b - 6.2), end + 4, i * 7).rotation.z = x * -0.42
  }
  // capot noir : pans, fentes d'air, creux de l'interrupteur
  add(loft([[joint, b - 1, 20], [joint, b - 0.6, 20], [joint - 12, b - 1, 19], [end + 6, b - 5, 18], [end + 1.5, b - 8, 16], [end, b - 10, 15]]), M.black)
  const vent = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9 })
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const slot = add(new THREE.BoxGeometry(15, 1.8, 1.4), vent, x * (out - 1.5 - i * 0.3), joint - 3.5 - i * 3.4, z * (out - 1.5 - i * 0.3))
        slot.rotation.y = x * z > 0 ? Math.PI / 4 : -Math.PI / 4
      }
  for (const i of [-1, 0, 1]) add(new THREE.BoxGeometry(2.2, 0.6, 24), vent, i * 6, end + 0.1, 0)
  add(new THREE.BoxGeometry(20, 0.6, 13), vent, 0, end + 0.1, 19)
  const rocker = add(new THREE.BoxGeometry(14, 4, 9), M.red, 0, end - 0.6, 19)
  rocker.rotation.x = 0.16
  add(new THREE.BoxGeometry(5, 0.3, 0.8), M.white, 0, end - 2.9, 21.5)
  // manchon du câble
  lathe([[6.2, 0], [6.2, -4], [5, -6], [5, -13], [4, -14]].map(([x, y]) => [x, end + y]), M.black).position.z = -ROUTER.cordBack
  fuse(body)

  // écritures : droites quand l'outil est à l'endroit, donc à l'envers ici
  const wide = b * 2 - 24
  for (const k of [-1, 1]) {
    const name = print(wide, 26, 0, (shoulder + joint) / 2 - 5, k * (b + 0.15), (c) => {
      text(c, 'metabo', 5, 13, 12, '#f2f4f1', 700)
      text(c, 'FM 500-6', 13, 22, 6, '#f2f4f1', 600)
    })
    name.rotation.set(0, k > 0 ? 0 : Math.PI, Math.PI)
    body.add(name)
  }
  return body
}
