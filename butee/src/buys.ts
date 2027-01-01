/** De la pièce cliquée aux lignes de `docs/achats.md` (`npm run check:butee`). */
import type { BuyRule } from '#lib/ui'

const LEFT = 'Reste des lots'
export const RULES: BuyRule[] = [
  [/^rail$/, /./, ['Rail MGN12']],
  [/^vis$/, /^Vis/, ['Vis T8']],
  [/^(vis|moteur|contact)$/, /./, [LEFT]],
  [/^carte$/, /^Carte/, ['Carte ESP32']],
  [/^carte$/, /^Pilote/, [LEFT]],
  [/^carte$/, /^Abaisseur/, ['Abaisseur']],
  [/^carte$/, /^Condensateur/, ['Condensateur']],
  [/^carte$/, /^Prise/, ['Alimentation 24 V', 'Prise à encastrer']],
  [/^carte$/, /^Lecteur/, ['Lecteur RC522']],
  [/^cables$/, /alimentation/, ['Alimentation 24 V']],
  [/^cables$/, /^Serflex/, []],
  [/^cables$/, /./, [LEFT]],
  [/^visserie$/, /./, [LEFT]],
  [/^fixation$/, /^Pions/, ['Pions de 10 mm']],
  [/^fixation$/, /^Vis M8/, ['Vis M8 à molette']],
  [/^petite$/, /./, []],
  [/^noms$/, /./, []],
  [/^places$/, /^Bagues/, ['Bagues']],
  [/^places$/, /^Trous/, ['Vis M8 à molette']],
  [/^places$/, /^Puces/, ['Puces']],
]
