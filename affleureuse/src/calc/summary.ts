import { boltCounts } from './bolts.ts'
import { forces, rim, STEPS_PER_MM } from './forces.ts'
import { BENCH, FEET, FENCE, LIFT, STICKS, TABLE } from './layout.ts'
import { mass } from './plates.ts'

const nb = (v: number, digits = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: digits })
/** Vis par taille, comptées sur le modèle. */
export const screwTable = (): string => ['| Vis | Nombre | Où |', '|---|---|---|', ...boltCounts().map((b) => `| ${b.name} | ${b.count} | ${b.uses.join(', ')} |`)].join('\n')
/** Mesures calculées sur le modèle. */
export const summary = (): string => {
  const f = forces()
  return [
    '| Mesure | Valeur |',
    '|---|---|',
    `| Plateau | ${2 * TABLE.half} × ${TABLE.front - TABLE.back} mm, à ${-BENCH} mm de l’établi, pieds compris (de ${-TABLE.floor + FEET.least} à ${-TABLE.floor + FEET.most}) |`,
    `| Hauteur de fraise | de ${LIFT.min} à ${LIFT.work} mm pour travailler, ${LIFT.max} pour changer de fraise |`,
    `| Fraise sortie de la pince | de ${STICKS.least} à ${STICKS.most} mm |`,
    `| Butée | de ${FENCE.min} à ${FENCE.max} mm de l’axe de la fraise |`,
    `| Plus petit pas du moteur | ${nb(f.step, 5)} mm (${STEPS_PER_MM} pas par mm) |`,
    `| Bois | environ ${nb(mass('fixe') + mass('chariot') + mass('butee'))} kg |`,
    `| Poids à monter | environ ${nb(f.moved)} kg, soit ${nb(f.weight, 0)} N |`,
    `| Poussée du moteur, vis mal graissée | environ ${nb(f.push, 0)} N |`,
    `| Pente de la vis | ${nb(f.leadAngle)}°. Elle retient seule sous ${nb(f.slipAngle)}° au pire frottement prévu |`,
    `| Butée poussée au milieu avec ${f.load} N | plie d’environ ${nb(f.bend)} mm |`,
    `| Bord d’une fraise de 12 mm | ${nb(rim(12), 0)} m/s |`,
  ].join('\n')
}
