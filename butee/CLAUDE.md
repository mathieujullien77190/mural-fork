# Butée automatique

Butée de longueur de la scie à onglet, outil de l'établi : un moteur amène son bras à la longueur écrite sur le téléphone. À l'étude, rien n'est acheté ni essayé. Les chemins partent de ce dossier. L'établi montre ce modèle (`#butee/sizes`, `#butee/machine`) et **garde les trous dans ses bandes**, à la demande de l'utilisateur : après un changement, `npm run check:etabli`, et `npm run export-cnc:butee` si le bois change.

| Chemin | Rôle |
|---|---|
| `src/sizes.ts` | **Source des cotes** : outil, places, blocs, chaque couche de bois (`stopPlates`), boîte de la carte (`CARD`), petite planche (`BACK`), attaches des fils (`TIES`). `PANEL` et `FENCE` : recopiés de l'établi, contrôlés par lui |
| `src/machine.ts` | L'outil en 3D, pièces du commerce comprises (`createLinear` de `#lib/three`, moteur de la CAO) ; fiches ; `away` : vue éclatée |
| `src/bench.ts`, `site.ts`, `scene.ts`, `main.ts` | Bout d'établi en blocs, tout ensemble, vue, page |
| `src/cut.ts` | Découpes pour son appli CNC, modèle `butee` ; nombre de feuilles |
| `src/board.ts` | Carte simulée : mêmes adresses, réponses et vitesses que `firmware/src/main.cpp` ; changer l'un, changer l'autre |
| `src/buys.ts`, `docs/achats.md` | Achats, et de la pièce cliquée à sa ligne (`npm run check:butee`) |
| `app/index.html` | **Seule source de la page du téléphone**, montrée dans la simulation ; `npm run app:butee` la recopie dans `firmware/src/page.h` |
| `firmware/` | Programme ESP32 (PlatformIO) ; `places.h` : cotes recopiées, contrôlées ; jamais chargé sur une carte |

## Règles

- Repère (mm) : x droite, depuis la lame, y haut, 0 au ras des tables, z vers soi, 0 au bord de devant. `u` : le long de l'outil, depuis son milieu.
- À sa demande : projet à part pour la version détaillée, « un peu comme l'affleureuse », avec une vue 3D (pièces, fiches, éclaté) et une vue simulation (téléphone à côté), deux onglets, à sa demande ; vrais rail, moteur et vis ; à gauche de la scie seulement ; fixé par-dessous, au bord de devant ; place reconnue par une puce, vis sans fin pour la longueur ; petite planche derrière le bois, fixée au bras, de quelques centimètres (`BACK`), et pas une cale posée contre le fond ; trous percés au mieux, puis chaque place mesurée à la règle : pas de gabarit.
- Scie dessinée comme sur l'établi, à sa demande (`#lib/mitre-saw`).
- Fils séparés, pas gainés, mais fixés, à sa demande : à plat contre la plaque, serflex dans des trous découpés (`TIES`).
- Colonne de la perceuse pas dessinée ici, à sa demande.
- **Pas de bouton Stop sur l'outil**, à sa demande : STOP sur la page seulement. Garder « ce n'est pas un arrêt d'urgence : débranche ».
- **Bois** : le contreplaqué de 10 mm de l'affleureuse, son choix (`WOOD`), découpé à la CNC, doublé là où il faut plus épais (`DOUBLED`) ; 390 × 310 au plus par pièce. Seule exception : la petite planche, **une seule pièce** de 15 qu'il coupe à la scie. Chaque pièce dessinée sans ses couches.
- Le bras **repose sur la table**, sans jour, et va jusqu'à la petite planche, à sa demande. Donc les pions ne sont jamais fixes : collés dans deux porte-pions à part, sinon l'outil ne sortirait plus ; il entre et sort par devant.
- Changement de place animé en entier, à sa demande : planche, molettes, sortie, glissade, retour. Noms au marqueur sur la table (`MARK`), et une flèche sur la table en face d'une autre sur l'outil, à sa demande ; vert si l'outil est à la bonne place, rouge sinon, sur le téléphone et en simulation, à sa demande.
- Choix de l'assistant, pas validés : neuf places, bras en U jusqu'au guide, 28,3 cm de course, petite planche vissée et réglée au papier, porte-pions à part, produits de la page Achats.
- Programme : rien ne bouge sans appui, arrêt si le téléphone se tait, contact fermé au repos, arrivée toujours vers la lame. Jamais de mot de passe dans le code.
- Reste des lots de l'affleureuse, à ne pas racheter : moteur, pilote, accouplement, paliers, écrou, contact, vis M3. Contreplaqué, vis papillon, écrous à griffes, colle, scotch, serflex : il les a, jamais dans les achats.
- Garder dans les textes : pas essayée, lame arrêtée quand le bras bouge, l'autre morceau libre, jamais deux butées, coupe droite seulement, aucun 230 V dedans, moteur jamais débranché sous tension.
