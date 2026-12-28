import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Réunit les pièces fixes d'un groupe : un seul objet par matière, au lieu d'un par morceau. La carte graphique a bien moins à faire. */
export const fuse = (group: THREE.Group): void => {
  group.updateMatrixWorld(true)
  const back = group.matrixWorld.clone().invert()
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>()
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    if (Array.isArray(o.material)) throw new Error('fuse : une seule matière par pièce')
    // le découpage en faces partagées change d'une forme à l'autre : toutes sans
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    g.clearGroups()
    g.applyMatrix4(back.clone().multiply(o.matrixWorld))
    byMaterial.set(o.material, [...(byMaterial.get(o.material) ?? []), g])
  })
  group.clear()
  for (const [material, list] of byMaterial) {
    // les pièces de la CAO n'ont pas de coordonnées de texture : sans elles pour tout le lot
    if (list.some((g) => !g.attributes.uv)) for (const g of list) g.deleteAttribute('uv')
    group.add(new THREE.Mesh(mergeGeometries(list), material))
  }
}
