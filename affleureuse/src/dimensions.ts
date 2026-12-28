import * as THREE from 'three'
import { canvasTexture } from '#lib/three'
import { TABLE } from './calc/layout.ts'

type P = [x: number, y: number, z: number]
export interface Dimension {
  label: string
  from: P
  to: P
  /** Du bord mesuré à la ligne de cote. */
  off: P
}
const cm = (mm: number) => `${(mm / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} cm`

/** Cotes d'encombrement ; `all` : boîte de toute la machine, câbles non compris. */
export const dimensionsOf = (all: THREE.Box3): Dimension[] => {
  const { half, front, back, floor } = TABLE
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

/** Lignes de cote, flèches et étiquettes. */
export const createDimensions = (list: Dimension[]): THREE.Group => {
  const group = new THREE.Group()
  const ink = new THREE.MeshBasicMaterial({ color: 0xb3341c })
  const thin = new THREE.MeshBasicMaterial({ color: 0xb3341c, transparent: true, opacity: 0.45 })
  const up = new THREE.Vector3(0, 1, 0)
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, tip = r) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(tip, r, a.distanceTo(b), 12), m)
    o.position.copy(a).lerp(b, 0.5)
    o.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
    group.add(o)
  }
  for (const { label, from, to, off } of list) {
    const [a0, b0, o] = [new THREE.Vector3(...from), new THREE.Vector3(...to), new THREE.Vector3(...off)]
    const [a, b] = [a0.clone().add(o), b0.clone().add(o)]
    const dir = b.clone().sub(a).normalize()
    const [a1, b1] = [a.clone().addScaledVector(dir, 16), b.clone().addScaledVector(dir, -16)]
    rod(a1, b1, 1.2, ink)
    rod(a1, a, 5, ink, 0)
    rod(b1, b, 5, ink, 0)
    rod(a0, a, 0.6, thin)
    rod(b0, b, 0.6, thin)
    const [w, h] = [label.length * 24 + 40, 64]
    const map = canvasTexture(w, h, (c) => {
      c.fillStyle = '#fffdf9'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#8f2612'
      c.font = '600 42px system-ui, sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(label, w / 2, h / 2 + 2)
    })
    // toujours lisible : devant tout le reste, et de la même taille à l'écran
    const text = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, sizeAttenuation: false, toneMapped: false }))
    text.scale.set((0.019 * w) / h, 0.019, 1)
    text.position.copy(a).lerp(b, 0.5)
    text.renderOrder = 10
    group.add(text)
  }
  return group
}
