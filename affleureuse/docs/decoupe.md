# Découpe

> **Mesure avant de couper.** Le trou du collier est à **66 mm**, pour un corps de 65,3 mm : tes 205 mm de tour. La fente de 5 mm rattrape l'écart en se fermant : il tient un corps de 64,4 à 66 mm. Les autres formes de l'affleureuse sont **estimées sur photo**. Coupe d'abord **une seule couche du collier**, et essaie-la : elle doit glisser sans forcer, puis serrer quand tu fermes la fente. Normalement, la fente se ferme de 2 mm environ. Si elle se ferme de plus de 3 mm, ne force pas, le bois casserait : ajoute une bande de papier de verre, dos contre le bois. La valeur se change dans `COLLAR_HOLE` (`affleureuse/src/calc/layout.ts`) : le modèle et les plans suivent.

- Tout est en **contreplaqué de 10 mm**. Rien ne dépasse **400 × 320 mm**, la zone de ta machine, moins 5 mm de chaque côté : 390 × 310 mm au plus.
- Les grandes planches (plateau, dos, côtés, bandeau, traverse, butée) sont en **deux couches collées**, chacune en morceaux, et goujonnées, sauf le plateau. Les joints sont décalés : derrière un joint, l'autre couche est toujours pleine. Le collier a quatre couches.
- Les plans sont à l'échelle 1, **sans jeu et sans compensation d'outil** : règle le diamètre de ta fraise ou la largeur du trait dans ton logiciel.
- **Mesure ton contreplaqué.** Du « 10 mm » fait souvent 9,5 à 10,3 mm. Les tenons et les fentes sont dessinés pour 10,0 : corrige `PLY` (`affleureuse/src/calc/layout.ts`), tout suit.
- **Au laser, fais d'abord un essai dans du 10 mm.** Il faut sans doute plusieurs passes. Vérifie que le bord reste droit sur toute l'épaisseur, et qu'un tourillon de 8 mm entre **serré** : le trait enlève un peu de bois, donc le trou sort plus grand. S'il flotte, réduis `DOWEL.radius` (`affleureuse/src/calc/plates.ts`).
- **Le couvercle de la niche tient en force** : il doit sortir à la taille exacte. Coupe-le en dernier, en ajoutant la largeur du trait à son contour (environ 0,2 mm au laser), et essaie-le.
- À la fraise, les coins intérieurs restent ronds : ajoute des dégagements dans ton logiciel, ou finis-les au ciseau.
- Les pièces « gauche » et « droite » sont en miroir : ne les retourne pas.

<!-- plans -->

## Liste des planches

<!-- planches -->
