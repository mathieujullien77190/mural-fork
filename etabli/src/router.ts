import * as THREE from 'three'
import { createMachine } from '#affleureuse/machine'
import { LIFT } from '#affleureuse/sizes'
import type { TakeModule } from '#lib/cad'
import { fuse } from '#lib/three'
import { ROUTER } from './calc/machines.ts'

/** Aucun câble dans l'établi, à la demande de l'utilisateur, pour que la vue reste fluide : ni fils, ni fiches, ni pinces. */
export const NO_WIRE = { parts: ['cables', 'zero'], label: /câble|^Fils? |^Fiche|^Rallonge|^Prise de l’arrêt|^Serflex/i }
/** Ce qui serre la planche par-dessus, devant la butée : enlevé ici seulement, à la demande de l'utilisateur, pour que sa face soit libre comme le guide de la scie. Boulons compris. */
export const NO_CLAMP = { parts: ['protecteur', 'presseurs'], bolts: ['Protecteur', 'Plaque de zéro', 'Cales de côté'] }
/** Pièces dedans, dont l'ombre ne se voit pas. */
const INSIDE = ['carte', 'contacts', 'vis-butee', 'vis-hauteur', 'rails-butee', 'rails-hauteur', 'fraises']
/** La vraie table d'affleureuse, avec la fiche de chacune de ses pièces. `align` : sa butée, 0 reculée à fond, 1 alignée avec le guide de la scie. */
export interface RouterTable { group: THREE.Group; meshes: { mesh: THREE.Mesh; key: string; label: string; info: string }[]; align: (t: number) => void; take: TakeModule }
/**
 * Construite une seule fois, puis reposée à chaque changement de machine : elle est lourde. C'est le modèle de son projet, pas une copie, à la demande de l'utilisateur :
 * tout changement là-bas se voit ici. Affleureuse descendue tout en bas, fraise sous la table, à sa demande ; butée reculée à fond, son dos à 1 cm du dos des poteaux. Ses câbles sont enlevés.
 */
export const createRouterTable = (take: TakeModule): RouterTable => {
  const table = createMachine(take)
  table.move(LIFT.home, ROUTER.fence)
  table.group.updateMatrixWorld(true)
  const meshes: RouterTable['meshes'] = []
  const away: THREE.Object3D[] = []
  // la butée glisse : ses vis vont avec elle
  const [screws, moving] = [new THREE.Group(), new THREE.Group()]
  let fence: THREE.Object3D | null = null
  const walk = (o: THREE.Object3D, bolt?: { group: string; use: string }) => {
    // ce que son projet cache au repos reste caché
    if (!o.visible) return
    const { part, unit } = o.userData
    if (o instanceof THREE.Mesh && part && unit) {
      if (NO_WIRE.parts.includes(part.id) || NO_CLAMP.parts.includes(part.id) || NO_WIRE.label.test(unit.label)) return void away.push(o)
      if (part.id === 'fixations') {
        if (bolt && NO_CLAMP.bolts.includes(bolt.use)) return void away.push(o)
        const copy = new THREE.Mesh(o.geometry, o.material)
        copy.applyMatrix4(o.matrixWorld)
        ;(bolt?.group === 'butee' ? moving : screws).add(copy)
        return void away.push(o)
      }
      if (part.id === 'butee') fence ??= o
      if (INSIDE.includes(part.id)) o.castShadow = false
      meshes.push({ mesh: o, key: `affleureuse-${unit.key}`, label: `Affleureuse · ${unit.label}`, info: part.info })
    }
    for (const c of o.children) walk(c, o.userData.bolt ?? bolt)
  }
  walk(table.group)
  for (const o of away) o.removeFromParent()
  // toutes les vis d'un seul tenant, sans ombre, et la souris passe à travers : à elles seules, un tiers de la machine
  fuse(screws)
  fuse(moving)
  for (const o of [...screws.children, ...moving.children]) {
    if (!(o instanceof THREE.Mesh)) continue
    o.raycast = () => {}
    meshes.push({ mesh: o, key: 'affleureuse-vis', label: 'Affleureuse · Vis et boulons', info: '' })
  }
  // le groupe de la butée est celui, juste sous la machine, qui porte sa face
  let slider = fence as THREE.Object3D | null
  while (slider?.parent && slider.parent !== table.group) slider = slider.parent
  if (!slider) throw new Error('butée de l’affleureuse introuvable')
  moving.position.z = ROUTER.fence
  slider.add(moving)
  table.group.add(screws)
  table.group.position.z = ROUTER.shift
  return { group: table.group, meshes, take, align: (t) => { slider.position.z = -THREE.MathUtils.lerp(ROUTER.fence, ROUTER.aligned, t) } }
}
