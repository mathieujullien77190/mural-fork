import * as THREE from 'three'
import { createMachine } from '#affleureuse/machine'
import type { TakeModule } from '#lib/cad'
import { fuse } from '#lib/three'
import { ROUTER } from './calc/machines.ts'

/** Aucun câble dans l'établi, à la demande de l'utilisateur, pour que la vue reste fluide : ni fils, ni fiches, ni pinces. */
export const NO_WIRE = { parts: ['cables', 'zero'], label: /câble|^Fils? |^Fiche|^Rallonge|^Prise de l’arrêt|^Serflex/i }
/** Pièces dedans, dont l'ombre ne se voit pas. */
const INSIDE = ['carte', 'contacts', 'vis-butee', 'vis-hauteur', 'rails-butee', 'rails-hauteur', 'fraises']
/** La vraie table d'affleureuse, avec la fiche de chacune de ses pièces. */
export interface RouterTable { group: THREE.Group; meshes: { mesh: THREE.Mesh; key: string; label: string; info: string }[] }
/**
 * Construite une seule fois, puis reposée à chaque changement de machine : elle est lourde. C'est le modèle de son projet, pas une copie, à la demande de l'utilisateur :
 * tout changement là-bas se voit ici. Fraise au ras de la table, butée reculée à fond, devant de sa table au bord de l'établi. Ses câbles sont enlevés.
 */
export const createRouterTable = (take: TakeModule): RouterTable => {
  const table = createMachine(take)
  table.move(0, ROUTER.fence)
  table.group.updateMatrixWorld(true)
  const meshes: RouterTable['meshes'] = []
  const away: THREE.Object3D[] = []
  const screws = new THREE.Group()
  const walk = (o: THREE.Object3D) => {
    // ce que son projet cache au repos reste caché
    if (!o.visible) return
    const { part, unit } = o.userData
    if (o instanceof THREE.Mesh && part && unit) {
      if (NO_WIRE.parts.includes(part.id) || NO_WIRE.label.test(unit.label)) return void away.push(o)
      if (part.id === 'fixations') {
        const copy = new THREE.Mesh(o.geometry, o.material)
        copy.applyMatrix4(o.matrixWorld)
        screws.add(copy)
        return void away.push(o)
      }
      if (INSIDE.includes(part.id)) o.castShadow = false
      meshes.push({ mesh: o, key: `affleureuse-${unit.key}`, label: `Affleureuse · ${unit.label}`, info: part.info })
    }
    o.children.forEach(walk)
  }
  walk(table.group)
  for (const o of away) o.removeFromParent()
  // toutes les vis d'un seul tenant, sans ombre, et la souris passe à travers : à elles seules, un tiers de la machine
  fuse(screws)
  for (const o of screws.children) {
    if (!(o instanceof THREE.Mesh)) continue
    o.raycast = () => {}
    meshes.push({ mesh: o, key: 'affleureuse-vis', label: 'Affleureuse · Vis et boulons', info: '' })
  }
  table.group.add(screws)
  table.group.position.z = ROUTER.shift
  return { group: table.group, meshes }
}
