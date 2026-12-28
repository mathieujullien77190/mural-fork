# À faire avant de construire

Projet en pause depuis le 28 décembre 2026. Rien n'est acheté, coupé ni essayé. Voici ce qui manque, dans l'ordre.

> **Ne coupe et ne perce rien avant les mesures de la scie.** Plusieurs longueurs de chevrons et la rallonge de droite en dépendent.

## 1. Mesurer la scie

**Scie débranchée, lame descendue.** Au millimètre, **sans les rails d'origine**, rallonge de la scie rentrée.

| À mesurer | Dans le modèle | D'où ça vient |
|---|---|---|
| **Hauteur**, du sol au dessus du plateau, aux quatre coins | 325 mm | Fiche Bosch de la version récente ; une notice donne 330 |
| **Largeur** du plateau, alu seul | 642 mm | Fiche Bosch |
| **Profondeur** du plateau, alu seul | 634 mm | **Douteux** : une fiche Bosch de 2017 donne 572. L'écart vient peut-être des rails d'origine |
| **Trous de fixation** : place et diamètre | 490 × 410 mm | **Estimé**. Aucune cote publiée trouvée |
| Du bord gauche du plateau **à la lame** | 321 mm, au milieu | Supposé |
| Du bord gauche et du bord droit **aux rainures** du guide d'angle | à 140 mm de la lame | Estimé |
| Du dessus du plateau **au haut de l'interrupteur** | 60 mm | Estimé. Le rail descend à 52 mm |
| **Bord gauche** : hauteur, et de combien la plaque « BOSCH » dépasse | 28 mm, sans plaque | Estimé. Sur une photo, le bord paraît plus haut |
| Épaisseur des pattes, place de la manivelle et de la sortie de sciure | | Estimé |

**Pour les trous, un gabarit en carton :**

1. À deux, pose la scie sur un grand carton plat, et marque le centre des quatre trous.
2. À l'équerre, reporte sur le carton les bords **gauche** et **avant** du plateau.
3. Enlève la scie. Mesure chaque trou depuis ces deux bords, puis les deux diagonales.
4. **Garde le carton** : il servira à percer les planches S1 et S2.

Vérifie aussi :

- que les rails d'origine se démontent **sans défaire la rallonge coulissante** de la scie ;
- que les bords du plateau sont droits, à la règle ;
- que la lame est **parallèle aux rainures** ; sinon, règle-la d'abord, avec la notice de la scie.

## 2. Mettre le modèle à jour

- Reporter ces mesures dans `SAW` et `SAW_BOXES` (`scie/src/calc/layout.ts`), puis relancer `npm run check`.
- Si la lame n'est pas au milieu du plateau, ou si les trous ne sont pas centrés, le modèle doit être adapté : il suppose que tout est symétrique.

## 3. Finir de dessiner

- **Rail du traîneau contre la scie.** Il est encore vissé à la première traverse, à 4 mm de la scie. L'idée retenue : deux cales, devant et derrière la plaque « BOSCH », et deux équerres sur les planches de la scie pour le pousser contre elles, **sans percer la scie**.
- **Rail de devant.** Il dépasse d'environ 40 cm sans appui devant la scie. À voir s'il faut un soutien.

## 4. Vérifier au magasin

- **Contreplaqué** : épaisseur vraie des deux plaques, compté 15 mm. Si elle change, les vis des plateaux aussi. Bords droits et plaque plate, à la règle.
- **Écrou marteau** : il doit passer droit dans la fente de 6,4 mm du rail.
- **Inserts M8** : le diamètre de perçage, dans leur notice. Fais un essai dans une chute.
- **Douille de 13** : elle doit entrer dans un trou de 20 mm.

## 5. Options, si besoin

- **Une traverse qui bouge** : cales de papier entre elle et le plateau. Si ça ne suffit pas, des vis de poussée M6 à côté des vis du plateau. Pas dessinées.
- **Traîneau qui frotte** : quatre bandes de ruban glissant dessous.
- **Châssis qui se balance** : des goussets en contreplaqué dans les coins. Pas dessinés.
- **Kit moteur** : à ajouter plus tard, une fois le guide bon à la main.
