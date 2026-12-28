import { nb } from '#lib/ui'
import { forces } from './forces.ts'
import { screwTable } from './screws.ts'
import { BAR, beltCuts, cordLength, cutPlan, HOLE, holeCount, joinerCount, leadLength, lengths, orderOf, type Layout, wallHoles } from './layout.ts'

const percent = (v: number) => `${nb(v * 100)} %`

/** Les mesures pour ce mur, en Markdown : tableau et plan de coupe. */
export const summary = (l: Layout): string => {
  const [f, belts, plan, cut] = [forces(l), beltCuts(l), cutPlan(l), lengths(l)]
  const sum = (parts: number[]) => parts.map((v) => nb(v)).join(' + ')
  const rows = [...new Set([...cut.top, ...cut.bottom])].sort((a, b) => b - a).map((v) => `| ${nb(v)} mm | ${wallHoles(v).map((h) => `${nb(h.at)} ${h.row > 0 ? 'H' : 'B'}`).join(', ')} |`).join('\n')
  return `| Pour un mur de ${nb(l.wall.width / 10)} × ${nb(l.wall.height / 10)} cm | |
|---|---|
| Zone que le feutre atteint | **${nb(l.area.width / 10)} × ${nb(l.area.height / 10)} cm** |
| Bords non dessinés | gauche ${nb(l.area.x / 10)} cm, droite ${nb((l.wall.width - l.area.x - l.area.width) / 10)} cm, haut ${nb(l.area.y / 10)} cm, bas ${nb((l.wall.height - l.area.y - l.area.height) / 10)} cm |
| Rail du haut | ${nb(l.rail.length)} mm, de gauche à droite : ${sum(cut.top)} |
| Rail du bas | ${nb(l.rail.length)} mm, de gauche à droite : ${sum(cut.bottom)} |
| Axe des rails | à ${nb(l.rail.top)} mm du plafond, et à ${nb(l.wall.height - l.rail.bottom)} mm du sol |
| Montant | ${nb(l.mast.length)} mm, de haut en bas : ${sum(cut.mast)} |
${l.bar === BAR ? `| Profilé à commander, coupé sur mesure | **${orderOf(l).map(([v, n]) => `${n} × ${nb(v)} mm`).join(', ')}** |` : `| Barres de ${nb(l.bar / 1000, 1)} m | **${plan.length}** |`}
| Côtés du cadre | 2 × ${nb(l.mast.length)} mm, comme le montant |
| Trous des côtés, percés ensemble | à ${[l.rail.top - 10, l.rail.top + 10, l.rail.bottom - 10, l.rail.bottom + 10].map((y) => nb(y - l.mast.y)).join(', ')} mm du haut de la barre |
| Diagonales du cadre, de coin à coin des rails | ${nb(Math.hypot(l.rail.length, l.rail.bottom - l.rail.top + 40))} mm, **égales à 1 mm près** |
| Raccords droits | ${joinerCount(l) ? `${joinerCount(l)}, deux par joint` : 'aucun'} |
| Courroies | 2 × ${nb(belts.rail)} mm, et 1 × ${nb(belts.mast)} mm |
| Cordelette du contrepoids | ${nb(cordLength(l))} mm, nœuds compris |
| Fil tendu qui guide le contrepoids | ${nb(leadLength(l) + 300)} mm, nœuds compris |
| Ce qui roule | environ ${nb(f.moving, 1)} kg |
| Ce que le mur porte en haut | environ ${nb(f.hung, 1)} kg |
| Vis du rail la plus chargée, au pire | ${nb(f.screw, 1)} kg, soit ${nb(f.stress)} N/mm² dans la vis |
| Rail du haut courbé entre deux vis | ${nb(f.dip, 2)} mm |
| Moteurs du montant | ${percent(f.effortX)} de leur force au démarrage |
| Moteur du feutre | ${percent(f.effortY)}, dont ${nb(f.cord, 1)} N pour faire glisser la cordelette |
| Montant courbé par l’appui du feutre, au milieu | ${nb(f.sag, 1)} mm |
| Montant courbé au démarrage, au milieu | ${nb(f.sway, 1)} mm |

${l.bar === BAR ? '' : `**Plan de coupe :** ${plan.map((b, i) => `barre ${i + 1} : ${b.map((v) => nb(v)).join(' + ')}`).join(' ; ')}. Le trait de scie est compté.`}

## Trous à percer dans les rails

Mesure depuis le bout gauche de chaque morceau. **H** : rainure de face du haut, **B** : celle du bas. En tout ${holeCount(l)} trous de ${nb(HOLE.through, 1)} mm.

| Morceau | Trous |
|---|---|
${rows}

## Vis, écrous et chevilles

${screwTable(l)}`
}
