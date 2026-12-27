import * as THREE from 'three'
import { CABLE_END, STRAIGHT } from './calc/wires.ts'
import { beltStrip, print, RUBBER, text } from '#lib/three'

// Ce qui est propre à ce robot : affichage de l'écran, trajet des courroies. Les pièces du commerce sont dans `lib/three`. Repère du modèle, en mm (y = hauteur depuis le mur).

/** Affichage de l'écran (zone active de 22,4 × 5,6 mm). */
/** L'écran est posé sur la face du capot : 5,9 mm plus haut que dans la CAO d'origine, où il est dessous. */
export const SCREEN_LIFT = 5.9
export const screenPrint = (): THREE.Mesh => {
  const m = print(22.4, 5.6, 0.2, 32.62 + SCREEN_LIFT, 9.4, (c) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, 22.4, 5.6)
    text(c, 'Mural', 0.8, 2.3, 2, '#eaf6ff', 700)
    text(c, '192.168.1.42', 0.8, 4.7, 1.7, '#eaf6ff', 500)
    c.fillStyle = '#eaf6ff'
    for (let i = 0; i < 4; i++) c.fillRect(18.6 + i * 0.8, 2.3 - 0.45 * (i + 1), 0.5, 0.45 * (i + 1))
  })
  const mat = m.material as THREE.MeshStandardMaterial
  mat.emissive.set(0xffffff)
  mat.emissiveMap = mat.map
  mat.emissiveIntensity = 1.4
  return m
}

/** Longueur d'une courroie achetée (`docs/achats.md`). */
export const BELT_LENGTH = 5000
/** Hors simulation : bout tendu montré, et angle où il touche la poulie. */
export const BELT_STRAND = 110
export const BELT_START = -Math.PI / 4
/** De l'axe de la poulie à la sortie du guide, où la courroie tombe vers le bas en un virage de `BELT_BEND` mm. */
export const BELT_OUT = 29.75
export const BELT_BEND = 4

const polyLength = (line: [number, number][]) => line.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0)
/** Ligne moyenne (x, z) de la courroie de gauche : `strand` mm de brin tendu, tour de la poulie depuis l'angle `start` où ce brin la touche, passage entre elle et le roulement, puis dehors par le guide. `hang` : avec le bout libre qui tombe, comme sur le mur, jusqu'au rouleau. */
const beltLine = (start: number, strand: number, hang: boolean): [number, number][] => {
  const [cx, cz, r] = [-44.75, -42.72, 10.14926 / 2]
  const line: [number, number][] = strand > 0 ? [[cx + r * Math.cos(start) + strand * Math.sin(start), cz + r * Math.sin(start) - strand * Math.cos(start)]] : []
  for (let i = 0; i <= 24; i++) {
    const a = start + (Math.PI / 2 - start) * (i / 24)
    line.push([cx + r * Math.cos(a), cz + r * Math.sin(a)])
  }
  line.push([cx - BELT_OUT, cz + r])
  if (!hang) return line
  for (let i = 1; i <= 12; i++) {
    const a = -Math.PI / 2 - (i * Math.PI) / 24
    line.push([cx - BELT_OUT + BELT_BEND * Math.cos(a), cz + r + BELT_BEND + BELT_BEND * Math.sin(a)])
  }
  line.push([cx - BELT_OUT - BELT_BEND, CABLE_END[2] + STRAIGHT])
  return line
}
export const beltGeometry = (start: number, strand: number, hang = false, phase = 0): THREE.BufferGeometry => beltStrip(beltLine(start, strand, hang), phase).translate(0, 36.8, 0)
/** Reste de la courroie de gauche, enroulé à plat sous le robot, à la hauteur du câble USB-C. */
const beltRoll = (): THREE.BufferGeometry => {
  const before = beltLine(BELT_START, BELT_STRAND, true)
  const [x, z] = before[before.length - 1]
  const [outer, gap] = [58, 2.2]
  const line: [number, number][] = [[x, z]]
  let left = BELT_LENGTH - polyLength(before)
  for (let i = 1; left > 0; i++) {
    const rho = outer - (gap * i) / 72
    const a = (i * Math.PI) / 36
    const [p, q] = [line[line.length - 1], [x - outer + rho * Math.cos(a), z + rho * Math.sin(a)]]
    const d = Math.hypot(q[0] - p[0], q[1] - p[1])
    const f = Math.min(1, left / d)
    line.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f])
    left -= d
  }
  return beltStrip(line, polyLength(before)).translate(0, 36.8, 0)
}

/** Les deux courroies entières : 110 mm tendus à 45° ; de chaque côté, le reste pend puis s'enroule. */
export const belts = () => {
  const roll = beltRoll()
  const moving: THREE.Mesh[] = []
  const sides = [1, -1].map((mirror) => {
    const g = new THREE.Group()
    const near = new THREE.Mesh(new THREE.BufferGeometry(), RUBBER)
    moving.push(near)
    g.add(near, new THREE.Mesh(roll, RUBBER))
    g.scale.x = mirror
    return g
  })
  /** Déroule `out` mm de plus vers les clous. */
  const feed = (out: number) => {
    moving[0].geometry.dispose()
    const geo = beltGeometry(BELT_START, BELT_STRAND + out, true)
    for (const m of moving) m.geometry = geo
  }
  feed(0)
  return { sides, feed }
}
