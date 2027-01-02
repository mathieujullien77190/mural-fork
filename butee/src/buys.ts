/** De la pièce cliquée aux lignes de `docs/achats.md` (`npm run check:butee`). */
import type { BuyRule } from '#lib/ui'

const LEFT = 'Reste des lots'
export const RULES: BuyRule[] = [
  [/^rail$/, /./, ['Rail MGN12']],
  [/^vis$/, /^Vis/, ['Vis T8']],
  [/^(vis|moteur|contact)$/, /./, [LEFT]],
  [/^carte$/, /^Carte/, ['Carte MKS DLC32']],
  [/^carte$/, /^(Pilote|Entretoises|Fiches)/, [LEFT]],
  [/^carte$/, /^Fiche en L/, ['Rallonge à fiche en L', 'Alimentation 24 V']],
  [/^cables$/, /alimentation/, ['Rallonge à fiche en L', 'Alimentation 24 V']],
  [/^cables$/, /^Serflex/, []],
  [/^cables$/, /./, [LEFT]],
  [/^visserie$/, /./, [LEFT]],
  [/^fixation$/, /^Tourillons/, ['Tourillons de 10 mm']],
  [/^fixation$/, /^Vis M8/, ['Vis M8 à molette']],
  [/^(petite|tel)$/, /./, []],
  [/^noms$/, /./, []],
  [/^places$/, /^Bagues/, ['Bagues']],
  [/^places$/, /^Inserts/, [LEFT]],
]
