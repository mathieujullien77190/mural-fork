# Robots dessinateurs et machines d'atelier

Six projets séparés, une page chacun, et un accueil (`index.html`). Chacun a son `CLAUDE.md`, avec ses fichiers, ses cotes et les choix de l'utilisateur : **le lire avant d'y toucher**.

| Dossier | Projet | État |
|---|---|---|
| `courroies/` | **V1**, robot pendu à deux courroies | Pièces commandées |
| `portique/` | **V2**, montant qui roule entre deux rails | À l'étude |
| `affleureuse/` | Table d'affleureuse à deux réglages motorisés | À l'étude |
| `scie/` | Châssis, rallonges et guide motorisé pour une scie sur table | À l'étude, en pause |
| `etabli/` | Établi de 5,49 m, machines interchangeables, et range-bois en face | À l'étude |
| `butee/` | Butée automatique de la scie de l'établi, détaillée, avec son programme | À l'étude |
| `lib/` | Bibliothèque partagée | |

« À l'étude » : rien n'est acheté ni essayé.

## Règles communes

- **Séparation** (`scripts/check-separation.mjs`) : un projet n'utilise jamais un fichier de l'autre, sauf l'établi, qui montre la vraie table d'affleureuse et la vraie butée, à la demande de l'utilisateur, par les entrées `#affleureuse/…` et `#butee/…` seulement. Après un changement de l'affleureuse ou de la butée : `npm run check:etabli` aussi. Ce qui sert à plusieurs va dans `lib/`, et s'utilise par une entrée `#lib/…` (déclarée dans `package.json`, `imports`), jamais par un chemin relatif. `lib/` ne connaît aucun projet. Un changement dans `lib/` les touche tous : tout contrôler.
- **Langue** : français (interface, commentaires, docs), code en anglais.
- **Commits** : Conventional Commits en anglais, faits par l'utilisateur, jamais de co-auteur ni de mention de l'assistant.
- **Rendu** : l'utilisateur le regarde lui-même. Ne pas ouvrir de navigateur, ne pas affirmer qu'un rendu est bon.
- **Honnêteté** : ce qui n'a pas été essayé en vrai, ou est estimé, reste annoncé comme tel dans les textes.
- **Sécurité** : ne jamais retirer un avertissement de danger. Servo ou signal sur la prise TTL de la carte : sa broche V sort du 12/24 V, ne jamais supprimer cet avertissement.
- **Doc** : quand une cote, une pièce ou un choix change, corriger dans le même geste les `docs/*.md` et le `CLAUDE.md` du projet. Ne pas y garder l'histoire des versions abandonnées : elle est dans Git.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Site local, port 5174 |
| `npm run typecheck`, `npm run check`, `npm run build` | **Après tout changement.** `check` : séparation, puis `check:courroies`, `check:portique`, `check:affleureuse`, `check:scie`, `check:butee` et `check:etabli` |
| `npm run wood`, puis `npm run export-cnc` | Après un changement du bois de la V1 |
| `npm run export-cnc:affleureuse -- <épaisseur>` | Après un changement du bois de l'affleureuse |
| `npm run export-cnc:etabli` | Après un changement d'une pièce de l'établi en contreplaqué de 3 mm : gabarits, boîtes, anneau et déflecteur |
| `npm run export-cnc:butee` | Après un changement du bois de la butée |
| `npm run app:butee` | Après un changement de `butee/app/index.html` : recopie la page dans le programme |
| `npm run app` | Après un changement de l'application ou des cotes de l'affleureuse |

Chaque push sur `main` met le site en ligne (`.github/workflows/pages.yml`).

Le site s'installe comme une application, à sa demande : `public/` (manifeste, icônes), `scripts/installable.mjs` (extension de Vite, qui l'ajoute à toutes les pages construites sauf l'application du téléphone de l'affleureuse) et `scripts/sw.js` (garde hors réseau les pages déjà ouvertes, seulement elles). Rien de tout ça en `npm run dev`.

## `lib/`

| Entrée | Contenu |
|---|---|
| `#lib/path` | Trajet d'un stylo dans le temps, points fondus. Sans dépendance |
| `#lib/cut` | Noms gravés des pièces, numérotés comme le projet CNC. Sans dépendance |
| `#lib/jigs` | Gabarits de perçage en contreplaqué de 3 mm : pièces d'un U ou d'un étui (`partsOf`), à plat avec leurs textes (`flatParts`), planches et plan SVG (`packJigs`, `jigSvg`, pour la scie). Utilisé par la scie et l'établi |
| `#lib/hardware` | Cotes des pièces du commerce (NEMA 17, poulie, écrou, carte et ses prises, `SOCKETS`), patin, palier, accouplement et écrou (`BLOCK`, `BEARING`, `COUPLER`, `NUT8`), bouts de câbles (`motorEnd`, `contactEnd`), tracé des fils (`rounded`, `bundle`). Sans dépendance |
| `#lib/drawing` | SVG, photo en hachures, dessins d'exemple. `scripts/` : `landscape.mjs`, `world.mjs` (demande world-atlas) → `drawings/*.json` (générés) |
| `#lib/three` | Matières, arêtes noires (`inkEdges`), pièces redessinées (poulie, courroie crantée, pilote, feutre, vis), bois (`block`, `board`, `plywood`, `letters` : chevrons percés et leurs repères ; contreplaqué à tranche unie, jamais le motif des plis, à sa demande), contact (`limitSwitch`), fiches (`wireEnd`, `plugBody`), fil d'un seul tenant (`strand`), `createStudio`, `createLiveScreen` (vraie page dans l'écran d'un téléphone en 3D), `quality` (ombres et finesse, réduites sur téléphone : sinon Chrome y coupe la 3D), `fuse` (un objet par matière), `lighten` (pareil, sur téléphone seulement), `createDimensions` (lignes de cote), `createRuler` (bouton « Mesurer » : accroché aux coins visibles, effacé quand une pièce bouge), `createLinear` (rail et patin MGN12, vis T8, palier, écrou, accouplement : les mêmes pour l'affleureuse et la butée), `threadedRod` et `hexagon` (tiges filetées, écrous à arêtes vives, matière mate `visserie`, à sa demande), `createJig`, `redLine` (gabarit monté, trait de pose), `createHighlight` (pièce en orange, par « Voir » ou au clic) |
| `#lib/shapes`, `#lib/mitre-saw` | Formes simples des machines dessinées ; la scie à onglet de l'utilisateur, pour l'établi et la butée |
| `#lib/cad` | Modules tirés de la CAO d'origine (`modules.glb`) ; `#lib/cad/read` : le même, hors navigateur |
| `#lib/ui` | Lecteur, choix du dessin, survol et clic des pièces, nombres, Markdown, `watchTrouble` (erreur affichée sur la vue 3D), `measureButton`, et les liens d'achat de la fiche d'une pièce : règles (`BuyRule`) dans `src/calc/buys.ts` de chaque projet, contrôlées contre les titres de `docs/achats.md`, ligne ouverte par l'adresse ; `base.css`, importé par la feuille de chaque projet |
