import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { material } from '../three/materials.ts'

// Lecture seule, sans adresse de fichier : marche aussi hors navigateur, pour les contrôles.

/** Un morceau d'un module tiré de la CAO d'origine, dans sa matière. Repère du robot de la V1. */
export interface CadMesh {
  module: string
  mesh: THREE.Mesh
}

/** Contenu de `modules.glb` : un objet par couple « module|matière ». */
export const readModules = async (data: ArrayBuffer): Promise<CadMesh[]> => {
  const gltf = await new GLTFLoader().parseAsync(data, '')
  const out: CadMesh[] = []
  gltf.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const [module, matter] = o.name.split('|')
    o.material = material(matter)
    out.push({ module, mesh: o })
  })
  return out
}

/** Une copie d'un module entier, décalée pour que le point `origin` de la CAO tombe en (0, 0, 0). */
export type TakeModule = (module: string, origin: [number, number, number]) => THREE.Group
export const takeFrom =
  (all: CadMesh[]): TakeModule =>
  (module, [x, y, z]) => {
    const g = new THREE.Group()
    for (const { module: name, mesh } of all) {
      if (name !== module) continue
      const copy = new THREE.Mesh(mesh.geometry, mesh.material)
      copy.position.copy(mesh.position).sub(new THREE.Vector3(x, y, z))
      copy.quaternion.copy(mesh.quaternion)
      copy.scale.copy(mesh.scale)
      g.add(copy)
    }
    if (!g.children.length) throw new Error(`module absent de la CAO : ${module}`)
    return g
  }
