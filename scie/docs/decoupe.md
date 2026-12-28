# Découpe

> **Mesure ta scie avant de couper.** Le plateau de 642 × 634 mm et la hauteur de 325 mm viennent de la fiche de la version récente. La tienne est plus ancienne.

## À mesurer sur la scie

1. Le plateau : largeur et profondeur.
2. La hauteur, du dessous des pieds au dessus du plateau.
3. Les trous de fixation des pieds : leur écart dans les deux sens.
4. **Ce qui dépasse derrière et à droite**, surtout les rails du guide. Le modèle leur laisse 60 mm derrière, et les fait passer 20 à 60 mm sous le dessus.
5. Les rainures du guide d'angle : largeur, profondeur, distance à la lame.
6. La sortie de sciure : elle doit rester libre.

Ces valeurs sont dans `SAW` et `SAW_BOXES` (`scie/src/calc/layout.ts`) : tout le reste suit.

## Bois

<!-- pieces -->

- **Les poteaux de même longueur se coupent ensemble**, avec une butée : ils seront pareils, même si la longueur n'est pas parfaite. Les pieds et les points de niveau rattrapent le reste.
- Les poutres et les traverses n'ont pas besoin d'être au millimètre.

## Panneaux

<!-- panneaux -->

- Les bords **le long de la scie** doivent être droits : garde les bords d'usine de ce côté.
- Casse un peu l'arête avant de la table de sortie, au papier de verre : la planche glissera dessus.
- Les deux rainures de la table de sortie se font à l'affleureuse, le long d'une règle, **une fois la table à niveau**. Reporte-les depuis celles de la scie, et fais-les 2 mm plus larges.

## Perçage

| Trou | Diamètre | Où |
|---|---|---|
| Boulons du châssis | 8 mm | Poutre et poteau serrés ensemble, percés d'un coup |
| Points de niveau, dans la poutre | 9 mm | Un peu large : le boulon doit monter et descendre |
| Points de niveau, dans la traverse | 8 mm | Plus un creux de 22 mm, profond de 8 mm, pour la tête |
| Planches de la scie | 8 mm | Même creux, pour que rien ne dépasse sous la scie |
| Vis des panneaux, dans la traverse | 6,5 mm | |
| Inserts des panneaux | Celui de la notice de l'insert | **13 mm de profondeur au plus**, avec une butée : le panneau en fait 19 |

La perceuse à colonne n'ira pas toujours assez loin : perce la moitié d'un côté, retourne, et finis de l'autre.
