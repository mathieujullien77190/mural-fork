import * as THREE from 'three'
import { FENCE, ROUTER, STICK } from '../calc/layout.ts'
import { PLATES, type Moving } from '../calc/plates.ts'
import { plankShape } from '../plank.ts'
import { createRouter } from '../router.ts'

// La machine en léger, pour un téléphone : mêmes planches et mêmes cotes que la vue 3D, sans vis, câbles ni modules.

const SKIP = new Set(['crochets', 'boite', 'enrouleur', 'pieds', 'fraises', 'telephone', 'ratelier'])

export const createModel = () => {
  const flat = (color: number, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...more })
  const clear = (opacity: number) => ({ transparent: true, opacity, depthWrite: false })
  const wood = flat(0xc99a62)
  const table = flat(0xb99a6c, clear(0.34))
  const guard = flat(0xe2c79c, clear(0.14))
  const ink = new THREE.LineBasicMaterial({ color: 0x3a2a18, transparent: true, opacity: 0.8 })
  const M = { steel: flat(0xc3c8ce, { roughness: 0.35 }), brushed: flat(0xd5d8db), black: flat(0x26282b), mark: flat(0x17181a), red: flat(0xc21d2b), white: flat(0xefede4) }

  const group = new THREE.Group()
  const lift = new THREE.Group()
  const fence = new THREE.Group()
  group.add(lift, fence)
  const home: Record<Moving, THREE.Group> = { fixe: group, chariot: lift, butee: fence }
  for (const p of PLATES) {
    if (SKIP.has(p.part)) continue
    const { shape, turn, off } = plankShape(p, 6)
    const g = new THREE.ExtrudeGeometry(shape, { depth: p.t, bevelEnabled: false, curveSegments: 12 }).applyMatrix4(turn)
    const over = p.part === 'table' || p.part === 'anneau'
    const o = new THREE.Mesh(g, over ? table : ['protecteur', 'aspiration'].includes(p.part) ? guard : wood)
    o.position.set(...off)
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(g, 40), ink)
    lines.position.set(...off)
    home[p.group].add(o, lines)
  }
  const rod = (r: number, l: number, m: THREE.Material, axis: 'y' | 'z') => {
    const g = new THREE.CylinderGeometry(r, r, l, 16)
    if (axis === 'z') g.rotateX(Math.PI / 2)
    return new THREE.Mesh(g, m)
  }
  for (const k of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8, 12, FENCE.rail.length), M.steel)
    rail.position.set(k * FENCE.x, FENCE.rail.y, FENCE.rail.back + FENCE.rail.length / 2)
    const screw = rod(4, 250, M.steel, 'z')
    screw.position.set(k * FENCE.x, FENCE.y, FENCE.screwBack + 125)
    group.add(rail, screw)
  }
  const router = createRouter(M)
  router.position.y = -STICK
  lift.add(router)

  const cutter = new THREE.Group()
  cutter.position.y = -STICK
  lift.add(cutter)
  let shown = ''
  /** Fraise droite, de diamètre `bit`, sortie de `stick`. */
  const setBit = (bit: number, stick: number) => {
    const key = `${bit}/${stick.toFixed(2)}`
    if (key === shown) return
    shown = key
    cutter.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose())
    cutter.clear()
    const cut = Math.min(20, stick - 6)
    const shank = rod(ROUTER.shank / 2, stick - cut + 14, M.steel, 'y')
    shank.position.y = (stick - cut - 14) / 2
    const body = rod(bit / 2, cut, M.red, 'y')
    body.position.y = stick - cut / 2
    cutter.add(shank, body)
  }
  setBit(12, STICK)
  return {
    group,
    move: (height: number, distance: number, bit: number, stick: number) => {
      lift.position.y = height
      fence.position.z = -distance
      setBit(bit, stick)
    },
  }
}
