import type * as THREE from 'three'
import type { Dimension } from '#lib/three'
import { BENCH, TABLE } from './calc/layout.ts'

type P = [x: number, y: number, z: number]
const cm = (mm: number) => `${(mm / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} cm`

/** Cotes d'encombrement ; `all` : boîte de toute la machine, câbles non compris. */
export const dimensionsOf = (all: THREE.Box3): Dimension[] => {
  const { half, front, back } = TABLE
  const floor = BENCH
  const list: [string, P, P, P][] = [
    ['Largeur du plateau', [-half, 0, front], [half, 0, front], [0, 0, 45]],
    ['Profondeur du plateau', [-half, 0, back], [-half, 0, front], [all.min.x + half - 45, 0, 0]],
    ['Hauteur du plateau', [-half, floor, front], [-half, 0, front], [-45, 0, 45]],
    ['Largeur totale', [all.min.x, floor, front], [all.max.x, floor, front], [0, 0, 110]],
    ['Profondeur totale', [all.max.x, floor, all.min.z], [all.max.x, floor, all.max.z], [70, 0, 0]],
    ['Hauteur totale', [all.max.x, floor, all.min.z], [all.max.x, all.max.y, all.min.z], [70, 0, 0]],
  ]
  return list.map(([name, from, to, off]) => ({ label: `${name} : ${cm(Math.hypot(...to.map((v, i) => v - from[i])))}`, from, to, off }))
}
