# Gabarits de perçage

Un gabarit en contreplaqué de 3 mm par sorte de trou, comme pour la table de la scie : il se cale sur le chevron, et tu passes le critérium dans les croix. Elles sont des deux côtés : tu traces les deux faces sans le bouger. Il y en a pour **tous les boulons du châssis et tous les réglages**. Les vis à bois des lambourdes n'en ont pas.

**Dessinés, pas encore essayés** : découpe d'abord un seul gabarit, et perce un seul croisement avec.

**Tout se trace et se perce avant le montage.** Écris le repère sur chaque chevron dès qu'il est coupé, avec « haut », « gauche » ou « devant » sur son bout.

## 1. Découper

Dans ton appli CNC, modèle « Établi, contreplaqué de 3 mm » : groupe « Gabarits de perçage », pièces GA. Leur nom et leur repère sont gravés dessus. Lunettes adaptées, fenêtre ouverte et fumée jusque dehors ; ne laisse jamais le laser couper seul.

Découpe d'abord le petit rectangle d'essai, EF : il a une fente de chaque largeur, 0,8, 1, 1,2 et 1,4 mm. Garde la plus étroite où la mine passe. Les gabarits sont à **1,2 mm** : s'il en faut une autre, dis-le-moi et je refais le modèle (`npm run export-cnc:etabli -- 1.4`).

## 2. Assembler

1. Colle les deux flancs dans les encoches du dos, bien d'équerre. **Glisse une chute de chevron dedans** pendant que ça sèche.
2. Ceux « en butée » : glisse le fond dans les deux fentes au bout, et colle-le. Les étuis n'ont pas de fond, mais une quatrième **face**.
3. Il doit **coulisser sans forcer, et sans bouger de travers**. Trop serré : ponce un peu l'intérieur.

Le chevron fait 58 × 64 : chaque gabarit n'entre que dans un sens. S'il force ou s'il flotte, tourne le chevron d'un quart de tour.

**G1 et G2 se ressemblent** : 3 mm de différence. Lis les repères gravés sur le dos.

<!-- gabarits-liste -->

## 3. Poser

- **En butée** : pousse-le au bout du chevron jusqu'au fond. Rien à mesurer.
- **Contre un trait** : trace le trait à l'équerre, à la distance du tableau, enfile l'étui et amène son bord dessus. Il se pose **après** le trait : du côté opposé au bout d'où tu as mesuré.
- **Au ras** : le bord de l'étui pile au bout du chevron, sans trait.
- **G18, G19 et G20** : leur trou n'est pas au milieu. Tourne le **dos** comme c'est gravé : vers l'avant de l'établi, ou vers le centre de la place. Vérifie deux fois avant de percer.
- Les autres sont symétriques : garde quand même toujours le dos du même côté, un chevron n'est jamais exactement à la cote.

Sur les poteaux, tout se mesure **depuis le haut** : ils n'ont pas la même longueur, à cause de la pente du sol.

Dans la vue 3D, le bouton **Gabarits** les montre sur la table de droite, avec les traits en rouge sur les chevrons. **La distance est écrite à côté de chaque trait**, en mm, et la flèche montre le bout d'où la mesurer. Mesure toujours depuis ce bout, jamais d'un trait à l'autre : les erreurs s'ajouteraient.

<!-- poses -->

**Trou du pied** : pose **G4** au bas de chaque poteau, jusqu'au fond. La croix de son fond marque le milieu du bout. Là, ne trace pas celles des flancs.

## 4. Percer

1. Marque le centre de chaque croix au pointeau, ou avec une vis.
2. **Boulons** : le logement d'abord, 20 mm, profond de 17, sur la face **dehors** du croisement, celle qui ne touche pas l'autre chevron. Jamais sur les deux faces. Puis 9 mm, la moitié de chaque côté.
3. **Réglages** : 8,5 mm à travers les poutres (H) et les coulisses (C1 à C5, C7). Dans les traverses (P) et les glissières (C6, C8, C9, C10), **par-dessous seulement**, sans traverser : c'est la place de l'insert, 38 mm de profondeur.
4. **Fais d'abord un seul croisement**, et monte-le. Si les deux boulons passent, continue.
