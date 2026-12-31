import * as THREE from 'three'
import { canvasTexture, strand } from '#lib/three'
import { AUTO, CABLE, HUB, outletY, POWER_STRIP, type Cord, type Tie } from './calc/power.ts'
import { MASTER, SOCKETS, type P3 } from './calc/layout.ts'
import { box, paint, rod } from './shapes.ts'

const M = { red: paint(0xd0301f, 0.4), white: paint(0xe9ebec, 0.5), grey: paint(0x9aa1a7, 0.6), hole: paint(0x26282b, 0.7), steel: paint(0xb4babf, 0.3, 0.8), black: paint(0x17181a, 0.75), tie: paint(0xf1f2f0, 0.5) }
/** Prises contre la face d'un poteau. Origine : cette face, au milieu du poteau ; elles regardent vers `dir`. */
export const createOutlets = (o: typeof POWER_STRIP, dir: number, hub: boolean, labels: readonly string[] = []): THREE.Group => {
  const g = new THREE.Group()
  const face = dir * o.deep
  g.add(box(hub ? M.grey : M.white, [Math.min(0, face), o.y, -o.wide / 2], [Math.max(0, face), o.y + o.long, o.wide / 2]))
  for (let n = 0; n < o.count; n++) {
    const y = outletY(o, n)
    g.add(rod(hub ? M.white : M.grey, o.pitch / 2 - 1, [face, y, 0], [face + dir * 0.8, y, 0]))
    for (const k of [-9.5, 9.5]) g.add(rod(M.hole, 2.6, [face, y, k], [face + dir * 1.2, y, k]))
    g.add(rod(M.steel, 2.4, [face, y + 10, 0], [face + dir * 5, y + 10, 0]))
  }
  // les bouts de papier : sur le côté tourné vers l'utilisateur, à la hauteur de chaque prise
  labels.forEach((text, n) => {
    const words = text.split(' ')
    const map = canvasTexture(280, 128, (c) => {
      c.fillStyle = '#f6efcf'
      c.fillRect(0, 0, 280, 128)
      c.fillStyle = '#14202c'
      c.font = '700 46px system-ui, sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      words.forEach((t, i) => c.fillText(t, 140, 66 + (i - (words.length - 1) / 2) * 52, 268))
    })
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(35, 16), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }))
    paper.position.set(face / 2, outletY(o, n), o.wide / 2 + 0.4)
    g.add(paper)
  })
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
/** Carré aux coins ronds, au milieu de l'origine. */
const rounded = (half: number, r: number) => {
  const s = new THREE.Shape()
  for (const [x, y, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) s.absarc(x * (half - r), y * (half - r), r, (a * Math.PI) / 2, ((a + 1) * Math.PI) / 2, false)
  s.closePath()
  return s
}
/**
 * Prise en saillie, blanche, socle puis capot un peu plus petit, ou interrupteur général, gris foncé, une grande touche. Tailles des fiches ; le reste est celui d'une prise française courante : puits rond, deux trous à 19 mm, broche de terre au-dessus.
 * Origine : milieu de la face de devant, tournée vers z.
 */
export const createSurface = (main: boolean): THREE.Group => {
  const { size, deep } = main ? MASTER : SOCKETS
  const g = new THREE.Group()
  const slab = (m: THREE.Material, shape: THREE.Shape, from: number, to: number) => {
    const q = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false, curveSegments: 20 }), m)
    q.position.z = from
    g.add(q)
  }
  if (main) {
    slab(M.black, rounded(size / 2, 10), -deep, -4)
    // allumé, enfoncé en haut
    const key = box(M.grey, [-33, -33, -6], [33, 33, -2])
    key.rotation.x = 0.05
    // la bande rouge est du ruban, à coller dessus : il n'est vendu que gris ou blanc
    const tape = box(M.red, [-33, -30, -2], [33, -20, -1.6])
    tape.rotation.x = 0.05
    return g.add(key, tape)
  }
  slab(M.white, rounded(size / 2, 6), -deep, -9)
  const [well, bottom] = [20.5, -8.5]
  const cover = rounded(size / 2 - 1.5, 6)
  cover.holes.push(new THREE.Path().absarc(0, 0, well, 0, 2 * Math.PI, true) as THREE.Path)
  slab(M.white, cover, -9, 0)
  // le bord du puits, en gris, pour qu'on le lise de loin
  g.add(new THREE.Mesh(new THREE.TorusGeometry(well, 0.7, 6, 32), M.grey))
  for (const k of [-9.5, 9.5]) g.add(rod(M.hole, 2.6, [k, -3, bottom - 0.4], [k, -3, bottom + 0.2]))
  return g.add(rod(M.steel, 2.4, [0, 7, bottom], [0, 7, -1]))
}
/** Fiche droite, enfoncée dans une prise dont la face est en `x`. */
export const plug = (x: number, y: number, z: number, dir: number): THREE.Mesh[] => {
  const { radius, long } = POWER_STRIP.plug
  return [rod(M.black, radius, [x + dir * 1.3, y, z], [x + dir * long * 0.6, y, z]), rod(M.black, radius * 0.8, [x + dir * long * 0.6, y, z], [x + dir * long, y, z], CABLE.lead + 2)]
}
export const cable = (way: readonly P3[], kind: Cord['kind']) => new THREE.Mesh(strand(way, CABLE[kind], 10), M.black)
/** Prise de la rallonge auto, tenue sur le fond par deux brides vissées, ouverte vers le bas, et son papier. Origine : le milieu de son dessous, contre le fond. */
export const createAuto = (): THREE.Group => {
  const { radius: r, high } = AUTO
  const g = new THREE.Group().add(rod(M.black, r - 3, [0, 0, r], [0, high, r]), rod(M.black, r, [0, 0, r], [0, 26, r]), rod(M.hole, r - 5, [0, -0.4, r], [0, 0, r]))
  for (const y of [34, 56]) g.add(rod(M.grey, r - 2, [0, y, r], [0, y + 6, r]), ...[-1, 1].map((k) => box(M.grey, [Math.min(k * (r - 8), k * (r + 12)), y, 0], [Math.max(k * (r - 8), k * (r + 12)), y + 6, 2])))
  const map = canvasTexture(280, 128, (c) => {
    c.fillStyle = '#f6efcf'
    c.fillRect(0, 0, 280, 128)
    c.fillStyle = '#14202c'
    c.font = '700 40px system-ui, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    ;['Aspi auto', '1 machine'].forEach((t, i) => c.fillText(t, 140, 40 + i * 50, 268))
  })
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(52, 24), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }))
  paper.position.set(r + 42, high / 2, 0.4)
  return g.add(paper)
}
export const createHub = () => createOutlets(HUB, 1, true)
export const createJunction = ({ from, to }: { from: P3; to: P3 }) => box(M.grey, from, to)
/** Attache à clouer : un petit étrier blanc par-dessus le câble, et la tête de son clou à côté. */
export const createTie = ({ at, axis, r, face, off = CABLE.off }: Tie): THREE.Mesh[] => {
  const n = face.findIndex((v) => v)
  const side = [0, 1, 2].find((a) => a !== n && a !== axis)!
  /** Boîte en largeur (`u`, en travers du câble) et en hauteur (`h`, depuis le bois). */
  const part = (m: THREE.Material, u0: number, u1: number, h0: number, h1: number, half: number) => {
    const [from, to] = [[...at] as P3, [...at] as P3]
    ;[from[axis], to[axis]] = [at[axis] - half, at[axis] + half]
    ;[from[side], to[side]] = [at[side] + u0, at[side] + u1]
    const wood = at[n] - face[n] * off
    ;[from[n], to[n]] = [wood + face[n] * h0, wood + face[n] * h1].sort((a, b) => a - b)
    return box(m, from, to)
  }
  const top = off + r
  return [part(M.tie, -r - 2, r + 2, top, top + 2, 4), part(M.tie, -r - 2, -r, 0, top, 4), part(M.tie, r, r + 7, 0, top, 4), part(M.steel, r + 2, r + 5, top, top + 1.5, 1.5)]
}
