# Robots dessinateurs

Trois projets séparés : deux robots qui dessinent au feutre sur un mur, et une table d'affleureuse.

| Dossier | Projet | État |
|---|---|---|
| [`courroies/`](courroies/) | **V1**, robot en bois pendu à deux courroies. C'est [Mural](https://github.com/nikivanov/mural) de Nik Ivanov, avec les pièces imprimées en 3D refaites en contreplaqué de 3 mm découpé au laser | Pièces commandées |
| [`portique/`](portique/) | **V2**, un montant qui roule entre deux rails : 176 × 177 cm dessinés avec des barres de 2 m, jusqu'à 266 × 244 cm sur un mur de 300 × 280 cm | À l'étude |
| [`affleureuse/`](affleureuse/) | Table d'affleureuse : hauteur de fraise et butée réglées par moteur | À l'étude |
| [`lib/`](lib/) | Bibliothèque partagée : dessins, pièces 3D, lecteur, style | |

```sh
npm install
npm run dev          # http://localhost:5174
```

Aucun projet n'utilise les fichiers de l'autre. Ce qui sert à plusieurs est dans `lib/`, et s'utilise par des entrées déclarées : `#lib/drawing`, `#lib/path`, `#lib/hardware`, `#lib/three`, `#lib/cad`, `#lib/ui`. `npm run check` le contrôle.

## V1 : dans l'app

| Page | Contenu |
|---|---|
| Vue 3D | Le robot complet, bois et modules, à plat ou au mur, éclaté, transparent |
| Simulation | Le robot dessine un SVG ou une photo (en hachures) sur le mur, pendu à ses clous ; points d'accroche de près ; cadre du plus grand dessin possible |
| Achats | Électronique, mécanique, visserie comptée |
| Montage | 13 étapes en 3D ; les pièces de l'étape sont en orange, avec leur nom gravé |
| Câblage | Fil par fil, réglage des pilotes, pièges |
| Logiciel | Installer le programme, dessiner, régler la précision |
| Mon mur | Taille du dessin → place des clous, longueur des courroies, inclinaison, calibration |
| Comment ça marche | L'idée, sans formules |

Les textes sont dans [`courroies/docs/`](courroies/docs/) et se lisent aussi sur GitHub.

## V1 : découper le bois

```sh
npm run wood         # refait courroies/wood/parts.json après un changement dans courroies/scripts/wood.mjs
npm run export-cnc   # envoie le bois, et lui seul, dans ../cnc/models/mural.model.json
npm run check        # les trois projets, et leur séparation
```

Le modèle « Mural » apparaît ensuite dans l'app CNC, avec le rangement sur planches et le pilotage du laser. Autre dossier : `npm run export-cnc -- D:/chemin/cnc`.

## V1 : état

Conçu et vérifié par le calcul. **Pas encore découpé ni monté en vrai** : découpe d'abord les pièces du servo, du pignon et du tube du stylo pour essayer les ajustements.

## V2 : dans l'app

Vue 3D à déplacer à la main, simulation du dessin avec sa durée, fichier G-code à télécharger, achats, montage, câblage, réglages FluidNC, mesures et plan de coupe pour ton mur. **Rien n'a été construit ni essayé.**

## Licence

Carte du monde : [Natural Earth](https://www.naturalearthdata.com/), domaine public.

D'après [nikivanov/mural](https://github.com/nikivanov/mural), © Nik Ivanov, licence [CC BY-NC 4.0](LICENSE.md) : usage non commercial, en citant l'auteur. Modifications : pièces converties en couches de bois, vue 3D, notice et calculs en français.
