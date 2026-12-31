/** De la pièce cliquée au chapitre qui la compte : « page/titre ». Ni produit ni prix choisis pour l'instant (`npm run check`). */
import type { BuyRule } from '#lib/ui'

const [WOOD, PANELS, BOLTS] = ['achats/Bois', 'achats/Panneaux', 'achats/Quincaillerie']
const [FENCE, KIT, SLED] = ['guide/Pièces, pour commencer', 'guide/Plus tard : le kit moteur', 'traineau/Pièces']
export const RULES: BuyRule[] = [
  [/^panneau-/, /./, [PANELS]],
  [/^(vis-plateaux|niveau|boulons|pieds|pieds-scie)$/, /./, [BOLTS]],
  [/^guide$/, /./, [WOOD, FENCE]],
  [/^(traverses|poteaux|poutres|planches)$/, /./, [WOOD]],
  [/^(molettes|chariots|rails-guide)$/, /./, [FENCE]],
  [/^(traineau|rail-traineau)$/, /./, [SLED]],
  [/^(moteurs-guide|courroies-guide|contacts-guide|carte|cables-guide)$/, /./, [KIT]],
  // sa scie, et le contreplaqué de 3 mm des gabarits
  [/^(scie|lame|gabarits|traits)$/, /./, []],
]
