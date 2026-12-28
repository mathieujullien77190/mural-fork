# Découpe

> **Mesure ta scie avant de couper.** Le plateau de 642 × 634 mm et la hauteur de 325 mm viennent de la fiche de la version récente. La tienne est plus ancienne.

## À mesurer sur la scie

1. Le plateau : largeur et profondeur.
2. La hauteur, du dessous des pieds au dessus du plateau.
3. Les trous de fixation des pieds : leur écart dans les deux sens, et leur diamètre.
4. **Ce qui dépasse derrière et à droite**, surtout les rails du guide. Le modèle leur laisse 40 mm derrière, et les fait passer 20 à 60 mm sous le dessus.
5. Les rainures du guide d'angle : largeur, profondeur, distance à la lame.
6. La sortie de sciure : elle doit rester libre.

Ces valeurs sont dans `SAW` et `SAW_BOXES` (`scie/src/calc/layout.ts`) : tout le reste suit.

## Bois

<!-- pieces -->

- **Dans l'ordre :** coupe chaque pièce 20 mm trop longue, dégauchis-la, puis coupe-la à sa longueur finie. Une pièce courte se redresse mieux, et en perdant moins de bois, qu'un chevron de 3 m.
- Dégauchis deux faces d'équerre, puis mets les deux autres à l'épaisseur. **Toutes les pièces à la même cote** : c'est plus important que 58 × 64 pile.
- **Les poteaux de même longueur se coupent ensemble**, avec une butée : ils seront pareils, même si la longueur n'est pas parfaite. Les réglages rattrapent le reste.
- Les poutres et les traverses n'ont pas besoin d'être au millimètre.

## Panneaux

<!-- panneaux -->

- Les bords **le long de la scie** doivent être droits : garde les bords d'usine de ce côté.
- Casse un peu l'arête avant de la table de sortie, au papier de verre : la planche glissera dessus.
- Les deux rainures de la table de sortie se font à l'affleureuse, le long d'une règle, **une fois la table réglée et verrouillée**. Reporte-les depuis celles de la scie, et fais-les 2 mm plus larges.

## Tiges filetées

Coupe à la scie à métaux ou à la disqueuse, **avec des lunettes**. Visse un écrou avant de couper : en le dévissant après, il remet le filet en état. Lime les deux bouts, pour ne pas te griffer dessus.

## Perçage

| Trou | Diamètre | Où |
|---|---|---|
| Tiges du châssis | 8 mm | Poutre et poteau serrés ensemble, percés d'un coup |
| Planches de la scie, sur leurs poutres | 8 mm | Pareil |
| Réglages, dans les poutres et les planches | 8,5 mm | La tige doit y tourner librement |
| Inserts M8, dans le dessous des traverses | Celui de la notice de l'insert | 35 mm de profondeur, pour le bout de la tige |
| Vis des panneaux, dans les traverses | **18 mm** | Plus grand que la vis, exprès : le panneau peut glisser de 6 mm |
| Inserts M6, dans le dessous des panneaux | Celui de la notice de l'insert | **13 mm de profondeur au plus**, avec une butée : le panneau en fait 19 |

La perceuse à colonne n'ira pas toujours assez loin : perce la moitié d'un côté, retourne, et finis de l'autre.
