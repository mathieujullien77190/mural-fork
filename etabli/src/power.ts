import * as THREE from 'three'
import { strand } from '#lib/three'
import { CABLE, HUB, outletY, POWER_STRIP, TIE_HOLES, type Cord, type Tie } from './calc/power.ts'
import type { P3 } from './calc/layout.ts'
import { box, paint, rod } from './shapes.ts'

const M = { red: paint(0xd0301f, 0.4), white: paint(0xe9ebec, 0.5), grey: paint(0x9aa1a7, 0.6), hole: paint(0x26282b, 0.7), steel: paint(0xb4babf, 0.3, 0.8), black: paint(0x17181a, 0.75), tie: paint(0xf1f2f0, 0.5) }
/** Prises contre la face d'un poteau. Origine : cette face, au milieu du poteau ; elles regardent vers `dir`. */
export const createOutlets = (o: typeof POWER_STRIP, dir: number, hub: boolean): THREE.Group => {
  const g = new THREE.Group()
  const face = dir * o.deep
  g.add(box(hub ? M.grey : M.white, [Math.min(0, face), o.y, -o.wide / 2], [Math.max(0, face), o.y + o.long, o.wide / 2]))
  for (let n = 0; n < o.count; n++) {
    const y = outletY(o, n)
    g.add(rod(hub ? M.white : M.grey, 21, [face, y, 0], [face + dir * 0.8, y, 0]))
    for (const k of [-9.5, 9.5]) g.add(rod(M.hole, 2.6, [face, y, k], [face + dir * 1.2, y, k]))
    g.add(rod(M.steel, 2.4, [face, y + 10, 0], [face + dir * 5, y + 10, 0]))
  }
  if (!hub) {
    // l'interrupteur, allumé : enfoncé en haut
    const y = o.y + o.long - 22
    g.add(box(M.hole, [Math.min(face, face + dir * 1.5), y - 14, -11], [Math.max(face, face + dir * 1.5), y + 14, 11]))
    const key = box(M.red, [-2.5, -12, -9], [2.5, 12, 9])
    key.position.set(face + dir * 2.5, y, 0)
    key.rotation.z = dir * 0.12
    g.add(key, box(M.white, [Math.min(face + dir * 4, face + dir * 6), y + 3, -0.6], [Math.max(face + dir * 4, face + dir * 6), y + 9, 0.6]))
  }
  return g
}
/** Fiche droite, enfoncée dans une prise dont la face est en `x`. */
export const plug = (x: number, y: number, z: number, dir: number): THREE.Mesh[] => {
  const { radius, long } = POWER_STRIP.plug
  return [rod(M.black, radius, [x + dir * 1.3, y, z], [x + dir * long * 0.6, y, z]), rod(M.black, radius * 0.8, [x + dir * long * 0.6, y, z], [x + dir * long, y, z], CABLE.lead + 2)]
}
export const cable = (way: readonly P3[], kind: Cord['kind']) => new THREE.Mesh(strand(way, CABLE[kind], 10), M.black)
export const createHub = () => createOutlets(HUB, 1, true)
export const createJunction = ({ from, to }: { from: P3; to: P3 }) => box(M.grey, from, to)
/** Crochet ouvert, vissé sous une poutre : le câble s'y pose et en sort à la main. */
export const createHook = ({ at: [x, y, z], top }: { at: P3; top: number }): THREE.Mesh[] => {
  const [r, low] = [1.6, y - CABLE.lead - 1.6]
  return [rod(M.steel, r, [x, top, z + 9], [x, low, z + 9]), rod(M.steel, r, [x, low, z + 9], [x, low, z - 8]), rod(M.steel, r, [x, low, z - 8], [x, y + 3, z - 8])]
}
/** Serflex : une bande autour de la poutre et du câble, ou un anneau sur son embase. */
export const createTie = ({ at, axis, r, plate, face, beam }: Tie): THREE.Mesh[] => {
  if (beam) {
    const [x, t, w] = [at[0], 1.3, 2.4]
    const [y0, y1, z0, z1] = [beam.from[1], beam.to[1], beam.from[2], at[2] + r]
    return [
      box(M.tie, [x - w, y0 - t, z0 - t], [x + w, y0, z1 + t]), box(M.tie, [x - w, y1, z0 - t], [x + w, y1 + t, z1 + t]),
      box(M.tie, [x - w, y0, z0 - t], [x + w, y1, z0]), box(M.tie, [x - w, y0, z1], [x + w, y1, z1 + t]), box(M.tie, [x - 4, at[1] + 10, z1], [x + 4, at[1] + 17, z1 + 5]),
    ]
  }
  if (plate) {
    const [x, y, z] = at
    const { up, wide } = TIE_HOLES
    const [back, front, t, w] = [z - r, z + r + plate, 1.3, 2.4]
    return [
      box(M.tie, [x - w, y - up - t / 2, back - t], [x + w, y + up + t / 2, back]), box(M.tie, [x - w, y - up - t / 2, front], [x + w, y + up + t / 2, front + t]),
      ...[-up, up].flatMap((h) => [box(M.tie, [x - w, y + h - t / 2, back], [x + w, y + h + t / 2, front]), rod(M.hole, wide / 2, [x, y + h, front], [x, y + h, front + 0.4])]),
      box(M.tie, [x - 4, y - 3.5, front + t], [x + 4, y + 3.5, front + 5]),
    ]
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.7, 1, 6, 20), M.tie)
  if (axis === 0) ring.rotation.y = Math.PI / 2
  if (axis === 1) ring.rotation.x = Math.PI / 2
  ring.position.set(...at)
  const k = face[2]
  const [wood, top] = [at[2] - k * CABLE.off, at[2] - k * (r + 0.2)]
  return [ring, box(M.tie, [at[0] - 9, at[1] - 9, Math.min(wood, top)], [at[0] + 9, at[1] + 9, Math.max(wood, top)])]
}
