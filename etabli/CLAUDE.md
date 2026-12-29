# Établi

Établi de 5,50 m avec une place au centre où les machines s'échangent. À l'étude, rien n'est acheté ni essayé. Les chemins partent de ce dossier.

| Chemin | Rôle |
|---|---|
| `src/calc/layout.ts` | **Source des cotes** : bois, tiges, places, fond, prises ; `LIMITS` : les curseurs |
| `src/calc/machines.ts` | Machines en blocs, socle (`tray`), chariot (`cart`) |
| `src/calc/summary.ts` | Barres, plaques, quincaillerie, flexion ; tableaux des pages (`<!-- barres -->`…) |
| `src/machine.ts`, `scene.ts`, `main.ts` | 3D et fiches ; vue ; page |
| `scripts/check.mjs` | Ce qui se traverse, sur toute la plage des curseurs, machine en place et pendant sa sortie |

## Règles

- Repère (mm) : x droite, y haut, z vers soi. Origine : milieu de la place du centre, au ras des tables, au bord de devant.
- Demandes de l'utilisateur : hauteur 97 cm ; tables de 60 cm de profondeur ; milieu du centre à 3,20 m du mur à gauche et 2,30 m à droite ; châssis identique à celui de `scie/` (sections, tiges noyées, réglages) ; un caisson de scie qui s'enlève ; une deuxième place pour l'affleureuse, pour ne pas démonter ; une troisième place à gauche où la perceuse à colonne reste montée ; les poteaux du fond d'un seul chevron, du sol au haut du fond ; la dégauchisseuse toujours au centre ; un fond plat où caler les planches, avec les prises dessus.
- Proposés, pas encore validés par lui : places de 72 cm, deuxième place à droite, perceuse au milieu de la table de gauche, coulisses et socles, chariot, hauteur du fond, nombre de prises, ouverture derrière la scie.
- Le socle est à 398 mm sous les tables : la hauteur de l'affleureuse, recopiée de `affleureuse/` (`ROUTER`). Si elle change là-bas, la reprendre ici.
- Scie : 70 × 80 cm mesurés par lui, le reste estimé. Perceuse et dégauchisseuse entièrement estimées : le dire dans les textes tant qu'il n'a pas mesuré.
- Le fond reste ouvert derrière le centre : le bras de la scie y passe.
- Les longues planches passent devant la colonne de la perceuse et sous son mandrin, mèche retirée : garder ce passage libre.
- Les tables ne sont jamais au-dessus de la table de sortie de la dégauchisseuse.
- Ne jamais retirer les avertissements de sécurité (machine débranchée avant un échange, molettes serrées, roulettes freinées, réglettes jamais en série, aucun 230 V à câbler).
