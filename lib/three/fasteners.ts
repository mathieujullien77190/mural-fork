import * as THREE from 'three'
import { quality } from './quality.ts'

// Visserie de toutes tailles : filetage et écrous à arêtes vives. Axe y, depuis y = 0 vers le haut.

/** Pas des vis métriques, en mm. */
const PITCH: Record<number, number> = { 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25 }
const V2 = (x: number, y: number) => new THREE.Vector2(x, y)
/** Profil tourné, une facette = une couleur : sans ça, l'éclairage arrondit les arêtes. */
const faceted = (profile: THREE.Vector2[], sides: number): THREE.BufferGeometry => {
  const g = new THREE.LatheGeometry(profile, sides).toNonIndexed()
  g.computeVertexNormals()
  return g
}
const made = new Map<string, THREE.BufferGeometry>()
const once = (key: string, make: () => THREE.BufferGeometry) => {
  const g = made.get(key) ?? make()
  made.set(key, g)
  return g
}

/** Tige filetée de diamètre `size` (anneaux, pas une hélice). Sur téléphone, un filet sur deux. */
export const threadedRod = (size: 3 | 4 | 5 | 6 | 8, length: number): THREE.BufferGeometry =>
  once(`tige ${size} ${length}`, () => {
    const pitch = PITCH[size] * (quality.small ? 2 : 1)
    const [crest, root] = [size / 2, size / 2 - 0.61 * PITCH[size]]
    const count = Math.max(1, Math.floor(length / pitch))
    const step = length / count
    const profile = [V2(0, 0), V2(root, 0)]
    for (let i = 0; i < count; i++) profile.push(V2(crest, (i + 0.5) * step), V2(root, (i + 1) * step))
    return faceted([...profile, V2(0, length)], quality.small ? 8 : 14)
  })

/** Écrou ou tête à six pans : `across` sur plats, coins cassés aux deux bouts. */
export const hexagon = (across: number, height: number): THREE.BufferGeometry =>
  once(`six pans ${across} ${height}`, () => {
    const r = across / Math.sqrt(3)
    const c = Math.min(0.09 * across, height / 4)
    return faceted([V2(0, 0), V2(r - c, 0), V2(r, c * 0.6), V2(r, height - c * 0.6), V2(r - c, height), V2(0, height)], 6)
  })
