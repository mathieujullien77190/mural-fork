# Planches

Traits rouges : la scie. Pour chaque planche de 800 × 600 :

1. Coupe les 600 mm en deux bandes : une de **320 mm**, le reste fait 277 ou 278.
2. Coupe chaque bande **au milieu** de sa longueur : 398,5 ou 399 mm.
3. Écris au crayon le nom rouge de chaque morceau (1A, 1B…).

## Le fichier pour ta machine

Il va dans ton projet CNC : modèle « Table d’affleureuse ». Que le bois, à sa place dans la table montée.

1. **Mesure l'épaisseur** de tes planches au pied à coulisse, à plusieurs endroits.
2. Dans le projet mural, lance `npm run export-cnc:affleureuse -- 9.7`, avec ton épaisseur, de 9,5 à 10,3. Sans nombre : 10. Fentes, tenons et places suivent ; le plan d'ici reste dessiné pour du 10.
3. Dans le projet CNC, onglet « Modèles 3D », choisis-le. Taille de planche **398 × 277** : les grandes pièces vont toutes seules sur du 400 × 320, tes morceaux A et B, marge de 5 mm. **Repars du coin** : ils ne font que 398,5 mm de large.

Chaque pièce est gravée d'un nom, écrit aussi sur le plan : **P** plateau, **B** butée, **C** caisson, **H** hauteur, **G** deux pièces de gauche. Deux pièces du même nom sont identiques.

Le CNC range à sa façon et demande une planche de plus que le plan d'ici, soit les neuf achetées et aucune pour les essais. Pour suivre le plan : une planche perso par morceau, avec les noms qu'il porte.

**Pas encore essayé dans du 10 mm.** D'abord le bouton « Tester le crantage » dans une chute : il dit si les tenons entrent. Les mortaises sont raccourcies de 0,4 mm et l'anneau grossi de 0,4 mm, à cause du trait du laser : c'est une estimation. **L'anneau doit entrer en force** ; s'il a du jeu, recoupe-le plus grand (`RING_EXTRA` dans `cut.ts`).

Le nom et les creux se gravent sur le dessus. Pour ne rien voir sur le plateau, décoche « Mettre le nom des pièces » sur ces planches, et écris-le au crayon dessous. Le rond gravé sur P-02 est le bord du creux de la prise USB-C : à creuser à la main.

## Le plan

Prévu pour un trait de scie de **3 mm au plus**. Ne coupe pas les 600 mm au milieu : la grande plaque du plateau fait 310 mm. **Coupe droit et d'équerre :** elle n'a que 4 mm de marge de chaque côté. Mesure aussi tes planches : elles doivent faire 800 × 600 en vrai.

Les pièces d'une même partie sont ensemble, une couleur chacune. Quelques petites bouchent les trous ailleurs. Rond en pointillés, sur le plateau : un creux de 2 mm, pas un trou.

<!-- plans -->
