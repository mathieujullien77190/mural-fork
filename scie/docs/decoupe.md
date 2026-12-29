# Découpe

> **Mesure ta scie avant de couper.** Le plateau de 642 × 634 mm et la hauteur de 325 mm viennent de la fiche de la version récente. La tienne est plus ancienne, et une autre fiche donne 572 mm de profondeur : voir la page **À faire**.

## À mesurer sur la scie

1. Le plateau : largeur et profondeur.
2. La hauteur, du dessous des pieds au dessus du plateau.
3. Les trous de fixation des pieds : leur écart dans les deux sens, et leur diamètre.
4. **Ce qui dépasse devant, derrière et à droite**, une fois le guide et les rails d'origine retirés. Il faut que rien ne dépasse du bord de devant, entre 12 et 70 mm sous le plateau : le rail passe à 3 mm, et rien qui dépasse derrière : la table de sortie vient contre la scie.
5. Les rainures du guide d'angle : largeur, profondeur, distance à la lame.
6. La sortie de sciure : elle doit rester libre.

Ces valeurs sont dans `SAW` et `SAW_BOXES` (`scie/src/calc/layout.ts`) : tout le reste suit.

## Bois

<!-- pieces -->

- **Écris son repère** (V1, H1, P1…) sur chaque chevron dès qu'il est coupé.
- **Dans l'ordre :** coupe chaque pièce 20 mm trop longue, dégauchis-la, puis coupe-la à sa longueur finie. Une pièce courte se redresse mieux, et en perdant moins de bois, qu'un chevron de 3 m.
- **Ta machine, une Metabo DH 330, est une raboteuse : elle ne redresse pas un chevron tordu**, elle copie la face posée sur sa table. Pour la première face, cale le chevron sans le forcer sur une planche bien plate qui passe avec lui. L'équerre entre deux faces se contrôle, elle ne la donne pas toute seule.
- Dégauchis deux faces d'équerre, puis mets les deux autres à l'épaisseur. **Toutes les pièces à la même cote** : c'est plus important que 58 × 64 pile.
- **Les poteaux de même longueur se coupent ensemble**, avec une butée : ils seront pareils, même si la longueur n'est pas parfaite. Les réglages rattrapent le reste.
- Les poutres et les traverses n'ont pas besoin d'être au millimètre.

## Panneaux

<!-- panneaux -->

- Les bords **le long de la scie** doivent être droits : garde les bords d'usine de ce côté.
- **Garde aussi un bord d'usine devant la rallonge et derrière la table de sortie** : les rails du guide prennent leur ligne. Contrôle ces deux bords à la règle, et ne les ponce pas.
- Casse un peu l'arête avant de la table de sortie, au papier de verre : la planche glissera dessus.
- **La table de sortie n'a pas de rainures.** La réglette du guide d'angle de la scie dépasse derrière en fin de coupe : elle buterait dessus. N'utilise pas ce guide sur une longue course tant que ce n'est pas réglé.

## Tiges filetées

Coupe à la scie à métaux ou à la disqueuse, **avec des lunettes**. Visse un écrou avant de couper : en le dévissant après, il remet le filet en état. Lime les deux bouts, pour ne pas te griffer dessus.

## Perçage

| Trou | Diamètre | Où |
|---|---|---|
| **Logements** des écrous du châssis, sur le dehors des deux pièces | **20 mm, profond de 13 mm** | Même centre que la tige. **Avant** le trou de 9 |
| Tiges du châssis, deux par croisement | **9 mm** | Tracées avec les **Gabarits** (page suivante). Un peu large exprès : ça pardonne un trou légèrement à côté, et c'est le serrage qui tient |
| **H1 sur H7**, deux tiges debout | 9 mm, avec un logement de 20 **profond de 17 mm**, dessus et dessous | Pose H1 sur H7, bien à sa place, serre-joint, et perce les deux d'un coup, loin du poteau V6. Dans H1 : à **72 et 102 mm du bout droit**, le premier à 14 mm de la face avant, l'autre à 14 mm de la face arrière |
| Planches de la scie, sur leurs poutres | 9 mm, avec un logement de 20 dessus et dessous | Les deux pièces serrées ensemble, percées d'un coup |
| Réglages, dans les poutres et les planches | **8,5 mm, pas plus** | La tige doit y tourner librement, sans ballotter |
| Écrous à tourillon, dans le dessous des traverses de sortie | 16 mm, à mesurer sur les tiens | À 40 mm du bout de derrière et 15 mm à droite du milieu, 30 mm de profondeur ; puis un trou de 9 mm dans le bout, 17 mm au-dessus du dessous |
| Inserts M8, dans le dessous des traverses | Celui de la notice de l'insert | 35 mm de profondeur, pour le bout de la tige. Au milieu du chevron, sauf sur **P1**, celle de devant : 15 mm plus vers toi, pour que la douille passe devant H5 |

**Logements d'abord**, à la mèche à fond plat (Forstner), avec la butée de profondeur de la perceuse : sa pointe marque le centre du trou de 9. À l'envers, la mèche n'a plus de bois pour se centrer.

### Vis des plateaux, dans les traverses

Par-dessous, à la colonne : d'abord le logement de **12 mm**, profond de **25 mm**, puis un trou de 6 mm au même centre, de part en part. Il reste 39 mm de bois sous la tête : **vérifie-le sur chaque trou**, avec moins la vis sortirait dessus.

<!-- vis-plateaux -->

La perceuse à colonne n'ira pas toujours assez loin : perce la moitié d'un côté, retourne, et finis de l'autre.
