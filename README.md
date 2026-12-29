# Robots dessinateurs

Six projets séparés : deux robots qui dessinent au feutre sur un mur, une table d'affleureuse, une grande table pour la scie, une découpeuse laser et un établi. Chacun a sa page : vue 3D, simulation, achats, montage, calculs, et selon le projet câblage, logiciel, plans.

**En ligne : <https://mathieujullien77190.github.io/mural-fork/>**

| Dossier | Projet | État |
|---|---|---|
| [`courroies/`](courroies/) | **V1**, robot en bois pendu à deux courroies. C'est [Mural](https://github.com/nikivanov/mural) de Nik Ivanov, avec les pièces imprimées en 3D refaites en contreplaqué de 3 mm découpé au laser | Pièces commandées |
| [`portique/`](portique/) | **V2**, un montant qui roule entre deux rails : 176 × 177 cm dessinés avec des barres de 2 m, jusqu'à 266 × 244 cm sur un mur de 300 × 280 cm | À l'étude |
| [`affleureuse/`](affleureuse/) | Table pour une affleureuse Metabo FM 500-6 : hauteur de fraise et butée réglées par moteur, depuis le téléphone, en contreplaqué de 10 mm | À l'étude |
| [`scie/`](scie/) | Châssis à hauteur d'homme pour une scie sur table Bosch GTS 10 J, avec deux grandes rallonges réglées au niveau à la visseuse, et un guide parallèle, à la main puis motorisé si on veut | À l'étude, en pause |
| [`laser/`](laser/) | Découpeuse laser fermée, diode de 60 W, pour des plaques de 1600 × 800 mm | À l'étude |
| [`etabli/`](etabli/) | Établi de 5,50 m : machines sur socles interchangeables au centre, perceuse à gauche, affleureuse à droite, fond plat avec prises | À l'étude |
| [`lib/`](lib/) | Bibliothèque partagée : dessins, pièces 3D, lecteur, style | |

```sh
npm install
npm run dev          # http://localhost:5174
npm run check        # les cinq projets, et leur séparation
npm run build        # types, puis le site dans dist/
npm run app          # refait l'application du téléphone (affleureuse/app/index.html.gz)
```

Il faut Node 24. À chaque push sur `main`, GitHub contrôle, construit et met le site en ligne (`.github/workflows/pages.yml`). Si un contrôle échoue, l'ancien site reste.

Le site s'installe sur le téléphone ou l'ordinateur, par le menu du navigateur. Une page déjà ouverte marche ensuite sans réseau.

Aucun projet n'utilise les fichiers de l'autre. Ce qui sert à plusieurs est dans `lib/`, et s'utilise par des entrées déclarées : `#lib/cut`, `#lib/drawing`, `#lib/path`, `#lib/hardware`, `#lib/three`, `#lib/cad`, `#lib/ui`. `npm run check` le contrôle.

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
```

Le modèle « Mural » apparaît ensuite dans l'app CNC, avec le rangement sur planches et le pilotage du laser. Autre dossier : `npm run export-cnc -- D:/chemin/cnc`.

## V1 : état

Conçu et vérifié par le calcul. **Pas encore découpé ni monté en vrai** : découpe d'abord les pièces du servo, du pignon et du tube du stylo pour essayer les ajustements.

## V2 : dans l'app

Vue 3D à déplacer à la main, simulation du dessin avec sa durée, fichier G-code à télécharger, achats, montage, câblage, réglages FluidNC, mesures et plan de coupe pour ton mur. **Rien n'a été construit ni essayé.**

## Table d'affleureuse : dans l'app

| Page | Contenu |
|---|---|
| Vue 3D | La machine, pièce par pièce ; bouton « Dimensions » |
| Simulation | L'application du téléphone commande la machine en 3D ; un bouton par geste à la main |
| Achats | Une liste numérotée, avec les quantités |
| Planches | Le plan de chaque planche de 800 × 600 mm, à scier en quatre morceaux pour une petite machine |
| Montage, Câblage, Logiciel | Pas à pas ; toutes les vis ; réglages FluidNC ; page web donnée par la carte, qui montre les deux mesures et règle la machine |
| Calculs, À faire | Efforts, précision, ce qui est estimé ; ce qui reste à mesurer et à essayer |

Les grandes planches sont en deux couches collées, en morceaux aux joints décalés.

```sh
npm run export-cnc:affleureuse -- 9.7   # le bois, et lui seul, dans ../cnc/models/affleureuse.model.json ; 9.7 : épaisseur mesurée, 10 sans rien
```

**Rien n'a été construit ni essayé.** Le corps de l'affleureuse est mesuré, le reste de ses cotes est estimé sur photo : mesure la tienne avant de découper.

> **Sécurité.** Une fraise à 32 000 tours par minute blesse gravement. La carte ne commande jamais l'affleureuse (230 V), et l'application non plus : c'est l'arrêt d'urgence, devant à droite, qui coupe tout. Essaie-le **avant la première coupe**. Débranche avant de toucher à la fraise.

## Table pour la scie : dans l'app

Vue 3D avec quatre curseurs (hauteur, rallonge de droite, table de sortie, largeur de coupe), simulation des réglages et des coupes, achats, découpe, gabarits de perçage au laser, montage, mise à niveau, guide, traîneau de coupe, calculs et liste de ce qui reste à faire. Les listes de bois et de boulons suivent les tailles choisies.

**Rien n'a été construit ni essayé**, et les cotes de la scie viennent de la fiche d'une version plus récente : mesure la tienne avant de couper.

> **Sécurité.** Débranche la scie avant de travailler dessus. Le couteau diviseur et le protecteur restent en place, et le guide ne se referme jamais vers l'arrière de la lame.

## Découpeuse laser : dans l'app

Vue 3D, simulation de quelques travaux avec leur durée, sécurité, achats, montage, câblage, réglages FluidNC et calculs.

**Rien n'a été construit ni essayé**, et le module laser est estimé sur photo : mesure le tien avant d'acheter le reste.

> **Sécurité.** Laser de classe 4 : un reflet peut rendre aveugle en un instant, et la machine peut mettre le feu. Caisson toujours fermé, coupure par relais et jamais par la carte, et **ne jamais laisser couper seul**. Lis la page **Sécurité** avant tout le reste.

## Établi : dans l'app

Vue 3D avec le choix de la machine à chaque place et trois curseurs (profondeur, hauteur, largeur de la place du centre), changement de machine, achats, découpe, calculs et liste de ce qui reste à faire.

**Rien n'a été construit ni essayé**, et les machines sont dessinées à peu près : mesure les tiennes avant de couper.

## Licence

Carte du monde : [Natural Earth](https://www.naturalearthdata.com/), domaine public.

D'après [nikivanov/mural](https://github.com/nikivanov/mural), © Nik Ivanov, licence [CC BY-NC 4.0](LICENSE.md) : usage non commercial, en citant l'auteur. Modifications : pièces converties en couches de bois, vue 3D, notice et calculs en français.
