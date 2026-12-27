# Mural en bois

Un robot qui dessine sur les murs, pendu à deux courroies. C'est [Mural](https://github.com/nikivanov/mural) de Nik Ivanov, avec les pièces imprimées en 3D refaites en **contreplaqué de 3 mm découpé au laser**. Électronique et programme sont ceux d'origine, variante carte MKS DLC32.

```sh
npm install
npm run dev          # http://localhost:5174
```

## Dans l'app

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

Les textes sont dans [`docs/`](docs/) et se lisent aussi sur GitHub.

## Découper le bois

```sh
npm run wood         # refait wood/parts.json après un changement dans scripts/wood.mjs
npm run export-cnc   # envoie le bois, et lui seul, dans ../cnc/models/mural.model.json
npm run check        # calculs, pièces, notice, export à jour
```

Le modèle « Mural » apparaît ensuite dans l'app CNC, avec le rangement sur planches et le pilotage du laser. Autre dossier : `npm run export-cnc -- D:/chemin/cnc`.

## État

Conçu et vérifié par le calcul. **Pas encore découpé ni monté en vrai** : découpe d'abord les pièces du servo, du pignon et du tube du stylo pour essayer les ajustements.

## Licence

Carte du monde : [Natural Earth](https://www.naturalearthdata.com/), domaine public.

D'après [nikivanov/mural](https://github.com/nikivanov/mural), © Nik Ivanov, licence [CC BY-NC 4.0](LICENSE.md) : usage non commercial, en citant l'auteur. Modifications : pièces converties en couches de bois, vue 3D, notice et calculs en français.
