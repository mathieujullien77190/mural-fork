import { rounded } from '#lib/hardware'
import { createMitreSaw } from '#lib/mitre-saw'
import { SAW } from './calc/machines.ts'
import { CENTRE_PLUG, POWER_STRIP } from './calc/power.ts'
import { cable, plug } from './power.ts'
import { collect, type Chunk } from './shapes.ts'

export { ANKLE, ELBOW, HUB, NECK } from '#lib/mitre-saw'
/** Son câble, du moteur à sa fiche, dans la prise du bas de la multiprise de gauche ; repère de la scie. */
const PLUG: [number, number, number] = [CENTRE_PLUG[0], CENTRE_PLUG[1], CENTRE_PLUG[2] - SAW.fence]
export const SAW_LEAD = rounded([[-190, 372, -40], [-170, 330, -140], [-96, 330, -240], [-90, 180, -300], [-90, 160, -586 - SAW.fence], [-190, 160, -586 - SAW.fence], [-236, 112, PLUG[2]], [-300, PLUG[1], PLUG[2]], PLUG], 40, 6) as [number, number, number][]
/** La scie de la bibliothèque, à sa place, avec son câble. */
export const createSaw = (): Chunk[] => {
  const { out, add } = collect('Scie')
  // il passe sous la scie avant de remonter à sa prise, à la demande de l'utilisateur
  add('câble', cable(SAW_LEAD, 'lead'), ...plug(PLUG[0] - POWER_STRIP.plug.long, PLUG[1], PLUG[2], 1))
  for (const { object } of out) object.position.z = SAW.fence
  return [...createMitreSaw(SAW.fence, SAW.open), ...out]
}
