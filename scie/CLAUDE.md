# Table pour la scie

Châssis, rallonges et guide motorisé pour une scie sur table Bosch GTS 10 J. À l'étude, rien n'est acheté ni essayé. Les chemins partent de ce dossier.

En pause depuis le 28 décembre 2026. Ce qui manque est dans `docs/a-faire.md` (page « À faire ») : d'abord les mesures de la scie. Tenir cette liste à jour.

| Chemin | Rôle |
|---|---|
| `src/calc/layout.ts` | **Source des cotes** : bois et boulons, pour une hauteur et deux tailles de rallonge ; `SAW`, `SAW_BOXES` : la scie |
| `src/calc/summary.ts` | Barres, coupes, quincaillerie, poids, flexion ; tableaux des pages (`<!-- barres -->`…) |
| `src/calc/fence.ts` | Guide : rails, chariots, molettes, puis `KIT`, le kit moteur qui s'ajoute plus tard ; la 3D, les plans laser (`cuts`) et les contrôles en sortent. Son chevron est dans `layout.ts` |
| `src/calc/sled.ts` | Traîneau de coupe et son rail, à gauche ; planches et liste de la page Traîneau |
| `src/calc/work.ts`, `src/work.ts` | Page « Simulation » : bois coupés au guide ou au traîneau (`JOBS`), servantes, conseils ; leur dessin |
| `src/calc/rail.ts` | Vraie coupe du rail (VEVOR 2040 en T), cotes du vendeur, inertie. Changer de profilé : reprendre ses cotes |
| `src/calc/panels.ts` | Vis des plateaux : places, trous, passage de la visseuse |
| `src/calc/plates.ts` | Contours des petites planches : tenons, entailles, écrous |
| `src/calc/cables.ts` | Câbles du kit : broches et trajets ; doit suivre le tableau de `docs/guide.md` (`npm run check`) |
| `src/calc/levels.ts`, `src/sim.ts` | Page « Simulation » : monter ou descendre chaque pièce, toutes ses tiges à la fois, et ce que ça donne ; couper un bois |
| `firmware/config.yaml` | FluidNC : X la largeur de coupe (deux moteurs), pour la table de départ ; doit suivre les cotes (`npm run check`) |
| `src/calc/buys.ts` | Fiche d'une pièce, à sa demande : un lien vers le chapitre qui la compte, faute de produits choisis, et la pièce en orange, dans l'onglet Vue 3D seulement, jamais en Simulation. Une nouvelle pièce y prend sa règle (`npm run check`) |
| `src/calc/templates.ts` | Gabarits laser de 3 mm pour les deux trous d'un croisement (`PAIR`), en U au bout d'un chevron, en étui fermé au milieu, son choix : plan SVG, et où les poser |
| `src/machine.ts`, `scene.ts`, `main.ts` | Table en 3D et fiches ; vue ; pages. La vue se refait quand un curseur bouge |

## Règles

- Repère (mm) : x droite, y haut, z vers soi. Origine : la lame, au ras du plateau de la scie.
- Scie de l'utilisateur : GTS 10 J, ancienne version, verte. Plateau et hauteur pris sur la fiche de la version récente, forme estimée : le dire dans les textes tant qu'il n'a pas mesuré.
- Le protecteur de lame n'est pas dessiné, à sa demande ; les textes disent qu'il reste monté.
- `scripts/check.mjs` cherche ce qui se traverse, écrous compris, sur toute la plage des curseurs (`LIMITS`).

### Sécurité

- Ne jamais retirer les avertissements de sécurité (scie débranchée, couteau diviseur et protecteur, guide jamais refermé). Garder l'avertissement avant la première coupe.
- La carte ne commande jamais la scie (230 V).
- Traîneau : la boîte derrière la butée, où la lame finit sa course, et la butée de fin restent : ne jamais les retirer ni les raccourcir.

### Châssis

- Une seule section de bois, les chevrons de pin de 63 × 70 de l'utilisateur, dégauchis à 58 × 64 (`THIN`, `TALL`). Tiges traversantes et inserts, aucune vis à bois dans le châssis ; les plateaux, eux, sont vissés par-dessous. Seul le guide a des moteurs, à sa demande.
- Tiges filetées dans le châssis (`FRAME_ROD`), au lieu de boulons longs : son choix, moins cher ; écrous et rondelles noyés (`POCKET`), à sa demande.
- Les poutres arrivent à fleur des poteaux, sauf là où un bout tomberait contre le côté d'une autre (`SHORT`, 3 mm) : H3 et H4 contre H1, à sa demande. H5 juste sous H3 et H4, derrière les poteaux, et une troisième poutre basse en largeur sous H1, à sa demande.
- Jamais quatre trous à la même hauteur dans un poteau, à sa demande : H1 se fixe sur H7 et pas sur V6, et n'a qu'une tige sur V5.
- Chaque chevron a un repère (`mark`) : V debout, H couché, P sous un plateau, à sa demande, S, R et G pour le reste ; le même dans la 3D, les tableaux et sur les gabarits.

### Niveau et plateaux

- La scie repose sur quatre réglages (`SAW_ROD`), à sa demande. Une fois réglée, elle est la référence : tout le reste se règle sur elle par des tiges filetées M8 (`LEVEL_ROD`) tournées à la visseuse par-dessous, à sa demande.
- Table de sortie pile au niveau de la scie, à sa demande ; les textes disent jamais plus haute.
- Panneaux posés contre la scie, vissés par-dessous à travers les traverses (`panels.ts`), à sa demande. Contreplaqué de 15 mm (`PANEL`), le plus épais de son magasin ; la table de sortie est une plaque entière de 1600 × 800, à sa demande, élargie vers la droite. Ni glissière ni panneau coulissant.
- Pas de rainure dans la table de sortie, mais aucune traverse derrière celles de la scie.

### Guide

- Il traverse toute la table, d'un rail devant la scie à un rail au bout de la table de sortie, à sa demande.
- Les rails sont fixés sous les panneaux, pas aux poteaux, à sa demande : serrés contre la traverse de devant à droite et contre la « barre du rail » au bout des traverses de sortie, ils suivent le plateau quand on règle son inclinaison. Leur ligne vient du bord du plateau, à sa demande : des cales de 3 mm restent entre les deux, et le chevron est 1 mm en retrait (`SHIM`).
- Les rails s'arrêtent à gauche de la lame : l'interrupteur doit rester libre.
- Chariots et supports en contreplaqué de 5 mm. Il s'enlève en le levant tout droit, molettes desserrées, à sa demande (`LIFTED`) : rien ne doit l'accrocher.
- Il marche d'abord à la main ; le kit moteur doit pouvoir s'ajouter après, sans rien refaire ; il est caché au départ dans la vue 3D, à sa demande.

### Traîneau

- Tout en contreplaqué de 10 mm, à sa demande. Ni couvercle ni joues au-dessus du bois, ni potence, ni contreforts côté sortie : il les a refusés. À la sortie, une planche rectangulaire ; de son côté, le fond s'arrête aux contreforts.
- Deux petites cales de serrage contre la butée (`PRESS`), à molette, qui montent, descendent et s'enlèvent, à sa demande.
- Un seul rail, à gauche, relié à celui de devant par une équerre au coin, à sa demande. Il passe au-dessus de l'interrupteur, dont la place est estimée : garder l'avertissement.
- Le guide et le traîneau ne servent jamais ensemble.
