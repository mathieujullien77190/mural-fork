import * as THREE from 'three'

// un trait fait 1 pixel, le minimum : la transparence l'affine encore
const ink = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.13, depthWrite: false })

/**
 * Trait noir sur chaque arête d'une planche extrudée le long de z, de 0 à `depth`. Il la suit et se cache avec elle, sans gêner le survol ni le clic.
 * Tracé sur le contour, pas sur les triangles : EdgesGeometry en ajoute au milieu des faces. `turn` : la rotation donnée à la planche.
 */
export const inkEdges = (mesh: THREE.Mesh, shape: THREE.Shape, depth: number, curveSegments: number, turn = new THREE.Matrix4()) => {
  const { shape: outline, holes } = shape.extractPoints(curveSegments)
  const at: number[] = []
  for (const line of [outline, ...holes]) {
    // un contour fermé répète parfois son premier point
    const pts = line.filter((p, i) => !p.equals(line[(i + 1) % line.length]))
    pts.forEach((p, i) => {
      const [before, next] = [pts[(i + pts.length - 1) % pts.length], pts[(i + 1) % pts.length]]
      for (const z of [0, depth]) at.push(p.x, p.y, z, next.x, next.y, z)
      // les facettes d'un arrondi ne sont pas des arêtes
      const [a, b] = [p.clone().sub(before), next.clone().sub(p)]
      if (Math.abs(Math.atan2(a.cross(b), a.dot(b))) > Math.PI / 6) at.push(p.x, p.y, 0, p.x, p.y, depth)
    })
  }
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).applyMatrix4(turn), ink)
  lines.raycast = () => {}
  mesh.add(lines)
}
/** Recule un peu la matière à l'affichage : le trait posé dessus reste net, sans scintiller. */
export const underInk = <T extends THREE.Material>(m: T): T => {
  m.polygonOffset = true
  m.polygonOffsetFactor = m.polygonOffsetUnits = 1
  return m
}
