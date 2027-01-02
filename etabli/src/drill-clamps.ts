import * as THREE from 'three'
import { block, inkEdges, threadedRod } from '#lib/three'
import { BATTEN, PANEL, type Layout, type P3, type Piece } from './calc/layout.ts'
import { clampGuide, clampHoles, DRILL_CLAMP } from './calc/drill-clamps.ts'
import { paint, rod, type Chunk } from './shapes.ts'

const C = DRILL_CLAMP
const black = paint(0x1c1e21)
const of = (...o: THREE.Object3D[]) => new THREE.Group().add(...o)
/** Fente à bouts ronds, d'un point à l'autre, dans une forme à plat. */
const slot = (shape: THREE.Shape, a: [number, number], b: [number, number]) => {
  const turn = Math.atan2(b[1] - a[1], b[0] - a[0])
  const hole = new THREE.Path()
  hole.absarc(a[0], a[1], C.hole / 2, turn + Math.PI / 2, turn + Math.PI * 1.5, false)
  hole.absarc(b[0], b[1], C.hole / 2, turn - Math.PI / 2, turn + Math.PI / 2, false)
  hole.closePath()
  shape.holes.push(hole)
}
/** Une forme vue de dessus, x puis −z, montée à plat. */
const flat = (material: THREE.Material, shape: THREE.Shape, thick: number, y: number) => {
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), material)
  inkEdges(mesh, shape, thick, 12)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = y
  return mesh
}
/** Les inserts, creux, 1 mm sous le dessus du plateau, à la demande de l'utilisateur : toujours là. Repère de l'établi. */
export const createClampHoles = (l: Layout, steel: THREE.Material): THREE.Group => {
  const ring = new THREE.Shape().absarc(0, 0, C.insert - 0.1, 0, 2 * Math.PI, false) as THREE.Shape
  ring.holes.push(new THREE.Path().absarc(0, 0, 4, 0, 2 * Math.PI, true) as THREE.Path)
  return of(...clampHoles(l).map(([x, z]) => {
    const insert = flat(steel, ring, 20, -C.sunk - 20)
    insert.position.set(x, -C.sunk - 20, z)
    return insert
  }))
}
/** Leurs trous dans une traverse : ce qui reste sous le plateau. */
export const clampPockets = (l: Layout, p: Piece) => clampHoles(l).filter(([x]) => p.part === 'traverses' && x > p.from[0] && x < p.to[0]).map(([x, z]) => ({ at: [x, p.to[1], z] as P3, axis: 1 as const, out: 1 as const, depth: C.deep - PANEL, radius: C.insert, through: false }))

/** Brides et guide montés sur une planche d'exemple. Repère de la perceuse. */
export const createDrillClamps = (pine: THREE.Material, fibre: THREE.Material, steel: THREE.Material): Chunk[] => {
  const { plate, fence, face } = clampGuide()
  const [half, back, inner] = [C.guide / 2, face - BATTEN.thin, C.guide / 2 - C.wide]
  const outline = new THREE.Shape([[-half, face], [half, face], [half, plate.from[2]], [inner, plate.from[2]], [inner, back], [-inner, back], [-inner, plate.from[2]], [-half, plate.from[2]]].map(([x, z]) => new THREE.Vector2(x, -z)))
  for (const k of [-1, 1]) slot(outline, [k * C.side, -(back - C.run[0])], [k * C.side, -(back - C.run[1])])
  /** Une tige dans son insert, sa rondelle et sa molette sur le bois, en `top`. */
  const stud = (x: number, z: number, top: number, long: number) => {
    const shank = new THREE.Mesh(threadedRod(8, long), steel)
    shank.position.set(x, -C.grip - C.sunk, z)
    // cinq branches, sur un moyeu ; la tige ressort au milieu
    const star = new THREE.Shape(Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * 2 * Math.PI
      const r = C.star - 2.5 + 2.5 * Math.cos(5 * a)
      return new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))
    }))
    const knob = flat(black, star, C.nut - 7, top + 8.6)
    knob.position.set(x, top + 8.6, z)
    return [shank, rod(steel, 8.4, [x, top, z], [x, top + 1.6, z]), rod(black, 9, [x, top + 1.6, z], [x, top + 8.6, z]), knob]
  }
  const { from, to, wide, thick } = C.plank
  const arms = [-1, 1].map((k) => {
    const [dx, dz] = [k * C.side - k * C.nose[0], C.stud - C.nose[1]]
    const away = Math.hypot(dx, dz)
    const shape = new THREE.Shape([[0, -BATTEN.tall / 2], [C.arm, -BATTEN.tall / 2], [C.arm, BATTEN.tall / 2], [0, BATTEN.tall / 2]].map(([u, v]) => new THREE.Vector2(u, v)))
    slot(shape, [C.slot[0], 0], [C.slot[1], 0])
    const put = (o: THREE.Object3D) => {
      const g = of(o)
      g.position.set(k * C.nose[0], 0, C.nose[1])
      g.rotation.y = Math.atan2(-dz, dx)
      return g
    }
    return { away, arm: put(flat(pine, shape, BATTEN.thin, thick)), heel: put(block([C.arm - C.heel, 0, -BATTEN.tall / 2], [C.arm, thick, BATTEN.tall / 2], pine)) }
  })
  return [
    { what: `Guide de perceuse, plaque : MDF de ${C.guide} × ${BATTEN.thin + C.ear} mm, découpée autour de la colonne`, object: of(flat(fibre, outline, PANEL, 0)) },
    { what: `Guide de perceuse : lambourde de ${C.guide} mm`, object: of(block(fence.from, fence.to, pine)) },
    { what: `Bride de perceuse : lambourde de ${C.arm} mm, à plat, fente de ${C.hole} mm`, object: of(...arms.map((a) => a.arm)) },
    { what: 'Cale sous le talon : une chute de la même épaisseur que ton bois', object: of(...arms.map((a) => a.heel)) },
    { what: 'Tiges filetées M8, rondelles et molettes', object: of(...[-1, 1].flatMap((k) => [...stud(k * C.side, C.stud, thick + BATTEN.thin, C.rod), ...stud(k * C.side, C.holes[0], PANEL, 50)])) },
    { what: `Exemple : planche ${wide} × ${thick}`, object: of(block([from, 0, face], [to, thick, face + wide], pine)) },
  ]
}
