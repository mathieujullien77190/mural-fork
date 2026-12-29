# Établi

Établi de 5,50 m avec une place au centre où les machines s'échangent. À l'étude, rien n'est acheté ni essayé. Les chemins partent de ce dossier.

| Chemin | Rôle |
|---|---|
| `src/calc/layout.ts` | **Source des cotes** : bois, tiges, places, fond, prises ; `START` : les tailles, fixes |
| `src/calc/machines.ts` | Machines en blocs, socle du centre (`tray`), traverses sous les pieds de l'affleureuse (`sleepers`), chariot (`cart`) |
| `src/calc/summary.ts` | Barres, plaques, quincaillerie, flexion ; tableaux des pages (`<!-- barres -->`…) |
| `src/calc/cuts.ts`, `src/cuts-page.ts` | Rangement des coupes dans les barres et les panneaux ; page « Calcul des coupes » : marges, prix, dessin. Barres de 3 m, 5 cm de marge par morceau, panneaux de 160 × 80 au plus, à sa demande |
| `src/saw.ts` | La scie de l'utilisateur, Bosch GCM 12 GDL (0601B23600), dessinée d'après les photos de sa fiche |
| `src/drill.ts`, `planer.ts`, `lamp.ts`, `vacuum.ts`, `bin.ts`, `shapes.ts` | Sa perceuse, sa raboteuse, les lampes, l'aspirateur, les bacs ; les formes communes |
| `src/router-plates.ts` | **Généré** : planches de l'affleureuse, sans électronique, moteurs, fraises ni rangement, à sa demande. Après un changement de son bois : `npm run router-plates` |
| `src/machine.ts`, `scene.ts`, `main.ts` | 3D et fiches ; vue ; page |
| `src/measure.ts` | Outil « Mesurer » : entre deux coins visibles, à sa demande. Ce sont les cotes du dessin |
| `scripts/check.mjs` | Ce qui se traverse, machine en place et pendant sa sortie |

## Règles

- Repère (mm) : x droite, y haut, z vers soi. Origine : milieu de la place du centre, au ras des tables, au bord de devant.
- Demandes de l'utilisateur : tailles fixes, sans curseur : hauteur 97 cm avec les pieds à mi-course, tables de 60 cm de profondeur, place du centre de 72 cm ; milieu du centre à 3,20 m du mur à gauche et 2,30 m à droite ; châssis identique à celui de `scie/` (sections, tiges noyées, réglages) ; un caisson de scie qui s'enlève ; chaque machine à une seule place (`bay`) : l'affleureuse à droite et la perceuse à gauche, qui n'en bougent plus, sans planche pour fermer leur trou ; les poteaux du fond d'un seul chevron, du sol à l'étagère ; la raboteuse (il l'appelle « dégauchisseuse ») toujours au centre ; un fond plat où caler les planches, et rien qui dépasse derrière les poteaux ; une bande de MDF debout sur le bord arrière de l'étagère, un peu plus haute que le fond (`BACK.over`), 160 cm au plus par morceau, joints de l'étagère au milieu des poteaux, parce que son mur n'est pas droit ; caissons des machines en lambourdes de 38 × 63 dégauchies à 34 × 58 (`BATTEN`), son choix, aussi pour les rails des bacs ; une étagère en MDF (`SHELF`) derrière le haut du fond, jamais plus profonde que les poteaux, sur des poteaux raccourcis pour elle, sous un bord qui reste libre pour pincer les lampes, fond en MDF de 15 mm (`MDF`), son choix : panneaux de 160 × 80 refendus en deux bandes de 398 mm, lame de 3 mm (`KERF`), morceaux les plus longs possible, joints sur un poteau ; quatre blocs de trois prises juste sous elle, dans l'épaisseur des chevrons et rentrés de 1 cm, aux deux bouts et de chaque côté du centre ; trois lampes à col de cygne réparties ; trois lambourdes de renfort sous chaque plateau entre deux traverses (`STAY`), sauf celui du milieu, au-dessus de H5, collées et vissées ; un aspirateur Kärcher sans sac, au sol à droite de la scie ; quatre bacs Euronorm de 60 × 40 × 32 (`BIN`) en bas, deux sous chaque table de gauche, et un de 20 de haut sous la perceuse, la scie et l'affleureuse, qui glissent sur des rails en lambourde (`rails`), collés, 2 mm de jeu en tout, arrêtés derrière par la même, sans planche dessous ; au-dessus de chaque paire, un tiroir, et trois sous la table de droite (`DRAWER`, `chests`), caisse en MDF et façade en contreplaqué, à sa demande, dessous remonté de 1 cm sur des tasseaux de MDF de 10 mm (`DRAWER.rib`), à sa demande, une seule épaisseur devant, ceux de droite seulement avec une encoche découpée pour poignée, qui s'ouvrent en entier, façade entre les poteaux et à fleur de leur devant, sur des coulisses faciles à poser.
- Proposés, pas encore validés par lui : places de 72 cm, deuxième place à droite, perceuse au milieu de la table de gauche, coulisses et socles, chariot, hauteur du fond, ouverture derrière la scie.
- Pas de contreplaqué sous l'affleureuse ni sous la perceuse, à sa demande : deux lambourdes en travers sous les pieds de l'affleureuse, qui sinon tomberaient entre les glissières ; sous la perceuse, un cadre d'un seul tenant, montants aux coins, droit sur les glissières. Pas de languettes de chaque côté de l'affleureuse : il les a retirées et cherche une solution au vide de 6 cm. La table de la perceuse est d'une seule pièce, en U, et son étau n'est pas dessiné, à sa demande.
- Le dessus du socle et des traverses est à 398 mm sous les tables : la hauteur de l'affleureuse (`ROUTER.height`). Si elle change là-bas, la reprendre ici.
- Scie : 70 × 80 cm mesurés par lui, hauteur de table de la fiche américaine, formes d'après photos ; son serre-joint n'est pas dessiné, à sa demande. Perceuse Bosch PBD 40 et raboteuse Metabo DH 330 : encombrement de leurs fiches, le reste estimé sur photo ; le dire dans les textes tant qu'il n'a pas mesuré.
- La vue 3D s'ouvre avec la perceuse, la scie et l'affleureuse, chacune à sa place ; un bouton par machine, à sa demande, scie et raboteuse l'une à la place de l'autre.
- Quatre réglages par place, scie comprise, **exactement le système des tables**, à sa demande : une « Glissière » au-dessus de chaque « Coulisse », comme une traverse sur sa poutre. Ni socle posé sur des bouts de tige, ni vis ou molette visible.
- 1 cm de jour entre poteaux et socles ou caissons (`TRAY.play`), à sa demande.
- Poutres basses d'un seul chevron, à sa demande : une pour toute la gauche, une pour toute la droite, devant et derrière.
- Vue 3D, à sa demande : une machine ajoutée ou enlevée glisse (`slide`, `change`).
- Aucun taquet au fond des places, à sa demande : quatre vis à bois à tête noyée retiennent le socle du centre, et d'autres les traverses de l'affleureuse et le cadre de la perceuse ; ne jamais les retirer des textes, il glisserait ; garder « rien ne l'arrête au fond » dans les textes.
- La scie recule jusqu'à 1 cm du mur (le dos des poteaux), à sa demande : ni fond, ni étagère, ni bande derrière elle. Sa poignée d'onglet dépasse devant de 13 cm.
- L'aspirateur (`VACUUM`) entre et sort en roulant : pas de poutre basse devant lui, et les poutres basses de ses côtés passent du côté des places. Il ne rentre plus sous 93 cm de haut, ou avec une place du centre de plus de 80 cm.
- Les longues planches passent devant la colonne de la perceuse et sous son mandrin, mèche retirée : garder ce passage libre.
- Raboteuse sans ses rallonges, table pile au ras de l'établi, à sa demande ; deux tablettes de contreplaqué bouchent le vide de chaque côté.
- Ne jamais retirer les avertissements de sécurité (machine débranchée avant un échange, vis serrées, roulettes freinées, blocs de prises jamais en série, aspirateur vidé avec un masque, aucun 230 V à câbler).
