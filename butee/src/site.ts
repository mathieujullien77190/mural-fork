import * as THREE from 'three'
import type { TakeModule } from '#lib/cad'
import { createBench } from './bench.ts'
import { createPlank, createStop, INK, PARTS as TOOL, type Part, type StopChunk } from './machine.ts'
import { STOP_PLACES, type StopPlace } from './sizes.ts'

export type { Part }
export interface Unit { key: string; label: string }
export const PARTS: Part[] = [
  ...TOOL,
  { id: 'places', label: 'Places', group: 'Établi', info: 'Neuf, toutes à gauche de la scie, percées devant, dans le renfort à fleur du bord : deux bagues, un insert M8. Dessus, seulement le nom, au marqueur.' },
  { id: 'noms', label: 'Noms des places', group: 'Établi', info: 'G1 à G9, au marqueur sur la table, à gauche de chaque place : le bras ne passe jamais dessus.' },
  { id: 'bois', label: 'Planche d’exemple', group: 'Établi', info: 'Contre le guide de la scie et la petite planche, le bout contre la butée. Seulement pour voir.' },
  { id: 'table', label: 'Tables', group: 'Établi', info: 'Seulement la partie à gauche de la scie. Cache-les pour voir les tourillons.' },
  { id: 'scie', label: 'Scie à onglet', group: 'Établi', info: 'Ta Bosch GCM 12 GDL, la même que dans le projet Établi, sans son cadre ni son câble.' },
]

/** Tout ce qui se voit : l'outil, sa planche et le bout d'établi. */
export const createSite = (take: TakeModule) => {
  const [group, tool, arm, lock] = Array.from({ length: 4 }, () => new THREE.Group())
  group.add(tool)
  tool.add(arm, lock)
  const meshes: THREE.Mesh[] = []
  const put = (id: string, label: string, object: THREE.Object3D, parent: THREE.Object3D) => {
    const part = PARTS.find((p) => p.id === id)
    if (!part) throw new Error(`pièce inconnue : ${id}`)
    const unit: Unit = { key: `${id}|${label}|${meshes.length}`, label }
    object.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.castShadow = o.receiveShadow = true
      Object.assign(o.userData, { part, unit })
      meshes.push(o)
    })
    parent.add(object)
  }
  const stop = createStop(take)
  const homes: Record<StopChunk['home'], THREE.Group> = { tool, arm, lock }
  // un groupe de plus : celui de la pièce porte déjà sa place
  const moved = stop.chunks.map(({ part, what, home, away, object }) => {
    const g = new THREE.Group().add(object)
    put(part, what, g, homes[home])
    return { g, away: new THREE.Vector3(...away) }
  })
  for (const { id, what, object } of createBench()) put(id, what, object, group)
  const plank = createPlank()
  const beam = new THREE.Group().add(plank.mesh)
  put('bois', 'Planche d’exemple : 140 × 27', beam, group)
  const names = meshes.filter((m) => (m.userData.part as Part).id === 'noms')
  return {
    /** Nom de la place de l'outil en vert, en rouge, ou au marqueur noir. */
    ink: (s: StopPlace | null, right: boolean | null) => names.forEach((m, i) => {
      const color = STOP_PLACES[Math.floor((i * STOP_PLACES.length) / names.length)] === s && right !== null ? (right ? INK.good : INK.bad) : INK.plain
      ;(m.material as THREE.MeshStandardMaterial).color.set(color)
    }),
    group, meshes, tool, arm, screen: stop.screen,
    /** L'outil à sa place, le bras en `u` ; `null` : enlevé. */
    pose: (s: StopPlace | null, u: number) => {
      arm.position.x = u
      stop.turn(u)
      tool.visible = beam.visible = !!s
      if (!s) return
      plank.fit(s, u)
      tool.position.x = s.x
    },
    /** Molette : 0 serrée, 1 dévissée, encore dans son trou. */
    unlock: (k: number) => {
      lock.position.z = 22 * k
      stop.unscrew(k * 5)
    },
    /** Planche d'exemple : 0 posée, 1 levée et partie. */
    lift: (k: number) => {
      beam.position.y = 220 * k
      if (k >= 1) beam.visible = false
    },
    explode: (k: number) => moved.forEach(({ g, away }) => g.position.copy(away).multiplyScalar(k)),
  }
}
