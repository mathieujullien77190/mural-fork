import * as THREE from 'three'

// un trait fait 1 pixel, le minimum : la transparence l'affine encore
const ink = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.13, depthWrite: false })

/** Trait noir sur chaque arête vive d'une pièce. Il la suit et se cache avec elle, sans gêner le survol ni le clic. */
export const inkEdges = (mesh: THREE.Mesh) => {
  // les facettes d'un arrondi ne sont pas des arêtes
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 30), ink)
  lines.raycast = () => {}
  mesh.add(lines)
}
/** Recule un peu la matière à l'affichage : le trait posé dessus reste net, sans scintiller. */
export const underInk = <T extends THREE.Material>(m: T): T => {
  m.polygonOffset = true
  m.polygonOffsetFactor = m.polygonOffsetUnits = 1
  return m
}
