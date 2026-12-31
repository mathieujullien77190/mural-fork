import * as THREE from 'three'

const GLOW = new THREE.Color(0xff6a00)
/** Ce qu'une autre pièce cache se devine au travers. */
const through = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.35, depthFunc: THREE.GreaterDepth, depthWrite: false })

const glowing = new WeakMap<THREE.Material, THREE.Material>()
const glow = (m: THREE.Material): THREE.Material => {
  const known = glowing.get(m)
  if (known) {
    // l'opacité d'une matière se règle : sa copie orange la suit
    if (known.transparent !== m.transparent) known.needsUpdate = true
    known.transparent = m.transparent
    known.depthWrite = m.depthWrite
    if (m.opacity) known.opacity = m.opacity
    return known
  }
  const lit = m.clone()
  if (lit instanceof THREE.MeshStandardMaterial) {
    lit.color.lerp(GLOW, 0.55)
    lit.emissive.copy(GLOW)
    lit.emissiveIntensity = 0.45
    // une pièce invisible, qui ne sert qu'au clic, se montre le temps d'être cherchée
    if (lit.opacity === 0) lit.opacity = 0.8
  }
  glowing.set(m, lit)
  return lit
}

/** Met des pièces en orange, une sélection à la fois. */
export const createHighlight = () => {
  let lit: { mesh: THREE.Mesh; before: THREE.Material | THREE.Material[]; ghost: THREE.Mesh }[] = []
  const clear = () => {
    for (const { mesh, before, ghost } of lit) {
      mesh.material = before
      ghost.removeFromParent()
    }
    lit = []
  }
  return {
    clear,
    set: (meshes: THREE.Mesh[]) => {
      clear()
      lit = meshes.map((mesh) => {
        const before = mesh.material
        mesh.material = Array.isArray(before) ? before.map(glow) : glow(before)
        const ghost = new THREE.Mesh(mesh.geometry, through)
        ghost.renderOrder = 1
        mesh.add(ghost)
        return { mesh, before, ghost }
      })
    },
    /** À chaque image : les câbles changent de forme quand la machine bouge. */
    sync: () => {
      for (const { mesh, ghost } of lit) ghost.geometry = mesh.geometry
    },
  }
}
