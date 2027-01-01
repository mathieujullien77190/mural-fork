import * as THREE from 'three'
import { BEARING, BLOCK, COUPLER, NUT8 } from '../hardware/index.ts'
import { lighten } from './fuse.ts'
import { material } from './materials.ts'
import { quality } from './quality.ts'

class Helix extends THREE.Curve<THREE.Vector3> {
  r: number
  length: number
  turns: number
  constructor(r: number, length: number, turns: number) {
    super()
    this.r = r
    this.length = length
    this.turns = turns
  }
  override getPoint(t: number, target = new THREE.Vector3()) {
    const a = t * this.turns * 2 * Math.PI
    return target.set(this.r * Math.cos(a), t * this.length, this.r * Math.sin(a))
  }
}

/** Rail MGN12, patin MGN12H, vis T8, palier KFL08, écrou anti-jeu et accouplement : les mêmes pièces du commerce pour tous les projets. */
export const createLinear = () => {
  const M = {
    steel: material('acier'),
    brushed: material('acier-brosse'),
    brass: material('laiton'),
    black: material('plastique-noir'),
    /** Creux dessinés en noir, posés sur une face : passent devant elle, sinon ils scintillent de loin. */
    mark: new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    /** Acier clair des patins ; leur creux, sablé, est plus sombre. */
    ground: new THREE.MeshStandardMaterial({ color: 0xc9c4ba, roughness: 0.42, metalness: 0.35 }),
    blasted: new THREE.MeshStandardMaterial({ color: 0x9b958a, roughness: 0.85, metalness: 0.2 }),
  }
  const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  /** Cylindre le long de l'axe 0 (x), 1 (y) ou 2 (z), centré. */
  const cyl = (axis: 0 | 1 | 2, r: number, length: number, m: THREE.Material, sides = 32) => {
    const g = new THREE.CylinderGeometry(r, r, length, sides)
    if (axis === 0) g.rotateZ(Math.PI / 2)
    if (axis === 2) g.rotateX(Math.PI / 2)
    const mesh = new THREE.Mesh(g, m)
    mesh.userData.round = axis
    return mesh
  }
  const at = <T extends THREE.Object3D>(g: THREE.Group, o: T, x: number, y: number, z: number): T => {
    o.position.set(x, y, z)
    g.add(o)
    return o
  }
  // ---- rails : trous lamés ; patin d'après la photo de l'annonce : deux bandes hautes, un creux entre elles, quatre trous, deux bouts noirs et leurs vis ----
  const rail = (length: number, holes: number[]) => {
    const g = new THREE.Group() // le long de y, du bois (z = 0) vers z
    const shape = new THREE.Shape([[-6, 0], [6, 0], [6, 2.6], [5, 3.6], [5, 5], [6, 6], [6, 7.6], [5.6, 8], [-5.6, 8], [-6, 7.6], [-6, 6], [-5, 5], [-5, 3.6], [-6, 2.6]].map(([x, z]) => new THREE.Vector2(x, -z)))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2).rotateX(-Math.PI / 2), M.steel))
    for (const h of holes) at(g, cyl(2, 3, 0.3, M.mark, 24), 0, h, 8)
    return lighten(g)
  }
  const block = () => {
    const g = new THREE.Group()
    const profile = (pts: number[][]) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))
    const slice = (s: THREE.Shape, length: number, y: number, m: THREE.Material) => at(g, new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false }).rotateX(-Math.PI / 2), m), 0, y, 0)
    const [w, h, steel] = [BLOCK.width / 2, BLOCK.height, 33.4]
    slice(profile([[-w, 3.4], [-6.6, 3.4], [-6.6, 8.6], [6.6, 8.6], [6.6, 3.4], [w, 3.4], [w, h - 0.4], [w - 0.4, h], [6.8, h], [6.2, h - 1], [-6.2, h - 1], [-6.8, h], [0.4 - w, h], [-w, h - 0.4]]), steel, -steel / 2, M.ground)
    at(g, box(12.4, steel - 0.1, 0.1, M.blasted), 0, 0, h - 0.98)
    for (const x of [-1, 1]) for (const y of [-1, 1]) at(g, cyl(2, 1.6, 0.1, M.mark, 24), x * BLOCK.holes, y * BLOCK.holes, h)
    const cap = profile([[0.5 - w, 3], [-6.4, 3], [-6.4, 8.4], [6.4, 8.4], [6.4, 3], [w - 0.5, 3], [w - 0.3, 4.5], [w - 0.3, h - 2], [w - 1.8, h - 0.5], [1.8 - w, h - 0.5], [0.3 - w, h - 2], [0.3 - w, 4.5]])
    const end = (BLOCK.length - steel) / 2
    for (const k of [-1, 1]) {
      slice(cap, end - 0.5, k > 0 ? steel / 2 : 0.5 - BLOCK.length / 2, M.black)
      for (const x of [-1, 1]) at(g, cyl(1, 1.5, 0.5, M.brushed, 20), x * 9.8, k * (BLOCK.length / 2 - 0.25), 8)
    }
    return lighten(g)
  }
  /** Vis T8 au pas de `lead`, le long de y depuis 0. */
  const screw = (length: number, lead: number) => {
    const g = new THREE.Group()
    const turns = (length - 2) / lead
    const thread = new THREE.TubeGeometry(new Helix(3.6, length - 2, turns), Math.round(turns * (quality.small ? 8 : 24)), 0.62, quality.small ? 4 : 5)
    at(g, cyl(1, 3.6, length, M.steel), 0, length / 2, 0)
    at(g, new THREE.Mesh(thread, M.steel), 0, 1, 0)
    return g
  }
  /** Palier posé en y = 0 ; ses oreilles le long de x. */
  const bearing = () => {
    const g = new THREE.Group()
    const s = new THREE.Shape()
    const [w, l] = [BEARING.width / 2, BEARING.length / 2]
    s.absarc(l - 6, 0, 6, -Math.PI / 2 + 0.6, Math.PI / 2 - 0.6, false).absarc(0, 0, w, Math.PI / 2 - 0.65, Math.PI / 2 + 0.65, false).absarc(6 - l, 0, 6, Math.PI / 2 + 0.6, 1.5 * Math.PI - 0.6, false).absarc(0, 0, w, 1.5 * Math.PI - 0.65, 1.5 * Math.PI + 0.65, false)
    s.holes = [-1, 1].map((k) => new THREE.Path().absarc(k * BEARING.holes, 0, 2.5, 0, 2 * Math.PI, true))
    s.holes.push(new THREE.Path().absarc(0, 0, 8, 0, 2 * Math.PI, true))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: BEARING.base, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2), M.brushed))
    // rond du palier, joint noir, bague de 12 mm qui dépasse, avec sa petite vis
    const lathe = (pts: number[][], m: THREE.Material) => g.add(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 40), m))
    const boss = 2 * BEARING.base
    lathe([[11, 0.4], [w - 0.6, 0.4], [w - 0.6, boss - 0.6], [w - 1.2, boss], [11, boss], [11, 0.4]], M.brushed)
    lathe([[6, 0.6], [11, 0.6], [11, boss - 0.6], [6, boss - 0.6]], M.black)
    lathe([[4, 0.4], [6, 0.4], [6, BEARING.depth], [4, BEARING.depth], [4, 0.4]], M.steel)
    at(g, cyl(0, 1.4, 0.4, M.black), 6, BEARING.depth - 2.2, 0)
    return lighten(g)
  }
  /** Écrou anti-jeu : bride en y = 0, ressort au-dessus ; ses trous le long de x. */
  const nut = () => {
    const g = new THREE.Group()
    // bride : un rond coupé par deux bords droits
    const turn = Math.asin(NUT8.width / NUT8.length)
    const s = new THREE.Shape().absarc(0, 0, NUT8.length / 2, -turn, turn, false).absarc(0, 0, NUT8.length / 2, Math.PI - turn, Math.PI + turn, false)
    s.holes = [[0, 3.7], [-NUT8.holes, 1.4], [NUT8.holes, 1.4]].map(([x, r]) => new THREE.Path().absarc(x, 0, r, 0, 2 * Math.PI, true))
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: NUT8.flange, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2), M.brass))
    g.add(new THREE.Mesh(new THREE.LatheGeometry([[4.1, NUT8.flange], [5, NUT8.flange], [5, 18.3], [6.8, 18.3], [6.8, NUT8.total], [4.1, NUT8.total], [4.1, NUT8.flange]].map(([r, y]) => new THREE.Vector2(r, y)), 32), M.brass))
    at(g, new THREE.Mesh(new THREE.TubeGeometry(new Helix(5.8, 14, 7), 160, 0.45, 6), M.steel), 0, 3.9, 0)
    return lighten(g)
  }
  const coupler = () => {
    const g = new THREE.Group()
    const [R, L] = [COUPLER.radius, COUPLER.length]
    const line: number[][] = [[4, 0], [R, 0], [R, 7]]
    for (let y = 8; y <= 17; y += 2.4) line.push([R, y], [R - 2.4, y + 0.2], [R - 2.4, y + 0.9], [R, y + 1.1])
    line.push([R, L], [4, L], [4, 0])
    g.add(new THREE.Mesh(new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), 36), M.black))
    for (const y of [3.5, L - 3.5]) {
      at(g, cyl(0, 1.5, 0.4, M.steel), R, y, 0)
      at(g, cyl(2, 1.5, 0.4, M.steel), 0, y, R)
    }
    return lighten(g)
  }
  return { rail, block, screw, bearing, nut, coupler }
}
