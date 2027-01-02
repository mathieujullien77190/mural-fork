import * as THREE from 'three'
import { block, hexagon, threadedRod } from '#lib/three'
import { BOLT, NUT, PANEL, TALL, WASHER } from './calc/layout.ts'
import { BLOCK_TOP, seat, VISE, viseParts } from './calc/rod-vise.ts'
import { createClamp, CLAMP_NAME } from './outrigger.ts'
import { paint, rod, slab, type Chunk } from './shapes.ts'

/** Le cale-tige sur la table de gauche, une tige filetée M8 dedans, prête à couper, à la demande de l'utilisateur. */
export const createRodVise = (pine: THREE.Material, fibre: THREE.Material, steel: THREE.Material): Chunk[] => {
  const { base, lip, block: body, jaw, foot, rest } = viseParts(8)
  const { x, mid, bolts, small, large, clamps, cut, screw, sunk } = VISE
  const side = (points: [number, number][]) => new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)))
  // vu de côté : un V dessus, l'autre dessous
  const vee = ({ from, to }: typeof body) => slab(pine, side([[from[2], from[1]], [mid - large, from[1]], [mid, from[1] + large], [mid + large, from[1]], [to[2], from[1]], [to[2], to[1]], [mid + small, to[1]], [mid, to[1] - small], [mid - small, to[1]], [from[2], to[1]]]), from[0], to[0])
  const plate = new THREE.Shape([[base.from[0], -base.from[2]], [base.to[0], -base.from[2]], [base.to[0], 0], [lip.to[0], 0], [lip.to[0], -base.to[2]], [lip.from[0], -base.to[2]], [lip.from[0], 0], [base.from[0], 0]].map(([a, b]) => new THREE.Vector2(a, b)))
  const sole = new THREE.Mesh(new THREE.ExtrudeGeometry(plate, { depth: PANEL, bevelEnabled: false }), fibre)
  sole.rotation.x = -Math.PI / 2
  const of = (...o: THREE.Object3D[]) => new THREE.Group().add(...o)
  const size = ({ from, to }: typeof body) => to.map((v, i) => Math.round(v - from[i])).sort((a, b) => b - a).join(' × ')
  const top = jaw.to[1]
  const studs = of(...[-1, 1].flatMap((k) => {
    const at = (g: THREE.BufferGeometry, y: number) => {
      const m = new THREE.Mesh(g, steel)
      m.position.set(x, y, mid + k * bolts)
      return m
    }
    const ring = new THREE.CylinderGeometry(8.4, 8.4, WASHER, 20).translate(0, WASHER / 2, 0)
    return [at(hexagon(13, BOLT.head), sunk - WASHER - BOLT.head), at(ring, sunk - WASHER), at(threadedRod(8, screw), sunk - WASHER), at(ring.clone(), top), at(hexagon(13, NUT), top + WASHER)]
  }))
  const held = new THREE.Mesh(threadedRod(8, 420), steel)
  held.rotation.z = -Math.PI / 2
  held.position.set(x - 320, BLOCK_TOP + seat(8).middle, mid)
  const mark = rod(paint(0xc02a1d), 4.6, [x + cut - 0.6, BLOCK_TOP + seat(8).middle, mid], [x + cut + 0.6, BLOCK_TOP + seat(8).middle, mid])
  return [
    { what: `${base.what} : ${size(base)} mm`, object: of(sole) },
    { what: `${lip.what} : ${size(lip)} mm, contre le bord de la table`, object: of(block(lip.from, lip.to, pine)) },
    { what: `T1 · ${body.what} : un petit V dessus, un grand dessous`, object: of(vee(body)) },
    { what: `${jaw.what} : lambourde de ${VISE.long} mm`, object: of(block(jaw.from, jaw.to, pine)) },
    { what: `${foot.what} : ${size(foot)} mm`, object: of(block(foot.from, foot.to, fibre)) },
    { what: `T2 · ${rest.what}, pour une tige longue`, object: of(vee(rest)) },
    { what: `Cale-tige : vis M8 × ${screw}, rondelles et écrous`, object: studs },
    { what: 'Exemple : tige filetée M8, trait en rouge', object: of(held, mark) },
    ...clamps.map((dx) => ({ what: CLAMP_NAME, object: of(...Object.values(createClamp(x + dx, PANEL, -PANEL - TALL))) })),
  ]
}
