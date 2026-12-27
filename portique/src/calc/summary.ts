import { forces } from './forces.ts'
import { beltCuts, cutPlan, pieces, type Layout } from './layout.ts'

const nb = (v: number, digits = 0) => v.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits })
const percent = (v: number) => `${nb(v * 100)} %`

/** Les mesures pour ce mur, en Markdown : tableau et plan de coupe. */
export const summary = (l: Layout): string => {
  const [f, belts, plan] = [forces(l), beltCuts(l), cutPlan(l)]
  return `| Pour un mur de ${nb(l.wall.width / 10)} × ${nb(l.wall.height / 10)} cm | |
|---|---|
| Zone que le feutre atteint | **${nb(l.area.width / 10)} × ${nb(l.area.height / 10)} cm** |
| Bords non dessinés | gauche ${nb(l.area.x / 10)} cm, droite ${nb((l.wall.width - l.area.x - l.area.width) / 10)} cm, haut ${nb(l.area.y / 10)} cm, bas ${nb((l.wall.height - l.area.y - l.area.height) / 10)} cm |
| Rails (2) | ${nb(l.rail.length)} mm chacun : ${pieces(l.rail.length).map((v) => nb(v)).join(' + ')} |
| Axe des rails | à ${nb(l.rail.top)} mm du plafond, et à ${nb(l.wall.height - l.rail.bottom)} mm du sol |
| Montant (1) | ${nb(l.mast.length)} mm : ${pieces(l.mast.length).map((v) => nb(v)).join(' + ')} |
| Barres de 2 m | **${plan.length}** |
| Courroies | 2 × ${nb(belts.rail)} mm, et 1 × ${nb(belts.mast)} mm |
| Ce qui roule | environ ${nb(f.moving, 1)} kg |
| Ce que le mur porte en haut | environ ${nb(f.hung, 1)} kg |
| Moteurs du montant | ${percent(f.effortX)} de leur force au démarrage |
| Moteur du feutre | ${percent(f.effortY)} |
| Montant courbé par l’appui du feutre, au milieu | ${nb(f.sag, 1)} mm |
| Montant courbé au démarrage, au milieu | ${nb(f.sway, 1)} mm |

**Plan de coupe :** ${plan.map((b, i) => `barre ${i + 1} : ${b.map((v) => nb(v)).join(' + ')}`).join(' ; ')}. Le trait de scie est compté.`
}
