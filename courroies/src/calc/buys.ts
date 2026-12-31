/** De la pièce cliquée aux lignes de `docs/achats.md` (`npm run check`). */
import type { BuyRule } from '#lib/ui'

const DUPONT = 'Fils Dupont'
export const RULES: BuyRule[] = [
  [/^motors$/, /./, ['Moteurs NEMA 17']],
  [/^pulleys$/, /./, ['Poulies GT2']],
  [/^bearings$/, /./, ['Roulements 623ZZ']],
  [/^belts$/, /./, ['Courroie GT2']],
  [/^board$/, /micro SD/, ['Carte micro SD']],
  [/^board$/, /./, ['Carte MKS DLC32']],
  [/^drivers$/, /./, ['Pilotes TMC2209', 'Dissipateurs bas']],
  [/^screen$/, /./, ['Écran OLED']],
  [/^servo$/, /./, ['Servo']],
  [/^marker$/, /^Vis à main/, ['Vis à main M3']],
  [/^marker$/, /./, ['Feutres']],
  [/^wires$/, /^Câble USB-C/, ['Câble d\'alimentation', 'Rallonge USB-C', 'Chargeur USB-C']],
  [/^wires$/, /^Moteur/, ['Moteurs NEMA 17']],
  [/^wires$/, /^Servo/, ['Servo', DUPONT]],
  [/^wires$/, /^Écran/, [DUPONT]],
  [/^screws$/, /./, ['Vis et écrou M3']],
  [/^w-/, /./, []],
]
