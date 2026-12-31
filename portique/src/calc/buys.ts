/** De la pièce cliquée aux lignes de `docs/achats.md`, ou à ses chapitres pour ce qui vient de la V1 (`npm run check`). */
import type { BuyRule } from '#lib/ui'

const [BARS, WHEELS, TNUT, LOCKNUT, ANGLES, M5, M3] = ['Profilé V', 'Roues en V', 'Écrous en T', 'Écrous M5 freinés', 'Équerres 20', 'Vis M5 bombées', 'Vis M3 cylindriques']
/** Reste des lots de la V1. */
const [LEFT, BOARD] = ['Déjà là', 'La carte et l\'alimentation']
const BELT = 'Courroie GT2'
const BIG = 'Rondelles M5'
export const RULES: BuyRule[] = [
  [/^(rail-haut|rail-bas|cotes)$/, /./, [BARS]],
  [/^montant$/, /^Barre/, [BARS]],
  [/^raccords$|^vis-mur$/, /./, ['Vis, écrous et chevilles']],
  [/^chariot-(haut|bas)$/, /^Roue/, [WHEELS, 'Entretoises de 8 mm', 'Vis M5 × 40', LOCKNUT]],
  [/^chariot-(haut|bas)$/, /^Galet/, [LEFT, M3]],
  [/^chariot-feutre$/, /^Roue/, [WHEELS, 'Entretoises de 6 mm', 'Vis M5 × 40', LOCKNUT]],
  [/^chariot-feutre$/, /^Plaque/, [WHEELS]],
  [/^chariot-feutre$/, /^Entretoise/, ['Vis M3 × 35 cylindriques']],
  [/^chariot-feutre$/, /^Bride/, ['Vis M3 fraisées']],
  [/^moteur-/, /^(Moteur|Poulie)/, [LEFT]],
  [/^moteur-feutre$/, /./, [M5, TNUT]],
  [/^courroies$/, /^(Tour|Brin)/, [BELT]],
  [/^courroies$/, /./, [M5, TNUT]],
  [/^courroie-feutre$/, /^Boucle/, [BELT]],
  [/^courroie-feutre$/, /./, [LEFT, 'Vis M3 × 35 fraisée']],
  [/^feutre$/, /^Feutre/, [BOARD]],
  [/^feutre$/, /./, ['Vis à main M3']],
  [/^ressorts$/, /^Ressort/, ['Ressorts de traction']],
  [/^ressorts$/, /./, [M3]],
  [/^pignons$/, /./, ['Pignon et crémaillère']],
  [/^servo$/, /./, [LEFT]],
  [/^contrepoids$/, /^Poids/, ['Acier rond', 'Anneaux à visser']],
  [/^contrepoids$/, /^Fil/, ['Cordelette']],
  [/^renvoi$/, /^Cordelette/, ['Cordelette']],
  [/^renvoi$/, /^Équerre/, [ANGLES, 'Anneaux à visser']],
  [/^carte$/, /^Pilote/, [LEFT]],
  [/^carte$/, /./, [BOARD]],
  [/^contacts$/, /^Contact/, ['Contacts de fin']],
  [/^cables$/, /moteur/, ['Câbles de moteur', 'Pince à sertir']],
  [/^cables$/, /contact/, ['Contacts de fin']],
  [/^cables$/, /servo/, ['Câble rond', 'Pince à sertir']],
  [/^cables$/, /./, [BOARD]],
  [/^fixations$/, /^Coin du cadre/, [ANGLES, 'Vis M5 × 60', BIG]],
  [/^fixations$/, /^Montant sur/, [M5, TNUT, ANGLES, BIG, LOCKNUT]],
  [/^fixations$/, /^Vis de la carte/, [M3]],
  [/^fixations$/, /^Équerres de la carte/, [ANGLES, 'Vis M5 × 16 fraisées', LOCKNUT]],
  [/^fixations$/, /^Support du contact/, [ANGLES, M5]],
  [/^fixations$/, /./, [M5, TNUT]],
  // tout le reste est en contreplaqué
  [/./, /./, []],
]
