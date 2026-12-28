# Calculs

<!-- mesures -->

## Pourquoi ta tige filetée marchait mal

Une tige filetée ordinaire est tordue, a du jeu, et guidait peut-être aussi le chariot. Ici **chacun son travail** : les rails guident, la vis pousse, le palier porte le poids, et l'écrou à ressort enlève le jeu.

## La vis retient-elle vraiment toute seule ?

Oui, avec une **petite marge**. Une vis au pas de 2 mm a une pente d'environ 5°, juste sous l'angle où le laiton graissé commence à glisser. Au pas de 8 mm, très courant, la pente dépasse 20° : la fraise descendrait. Les vibrations réduisent la marge. C'est pourquoi le **moteur reste alimenté** pendant la coupe (`idle_ms: 255`). Il peut pousser environ **98 N**, soit 10 kg, pour 2,2 kg à porter. Un moteur alimenté chauffe : tiède ou chaud, c'est normal ; brûlant au toucher, baisse le courant de son pilote. Garde quand même un œil sur la hauteur pendant les premières coupes : rien de tout ça n'a été essayé.

## Précision

- Le moteur fait des pas bien plus petits que ce que le bois permet. Vise **0,05 mm** en hauteur et **0,1 mm** à la butée, à vérifier sur la vraie machine.
- La butée plie un peu au milieu si tu appuies fort. Appuie près de la fraise, sans forcer.
- Le contreplaqué bouge avec l'humidité : refais le zéro au début de chaque séance.

## Ce qui est estimé

- Les cotes de l'affleureuse, calculées sur tes photos avec une règle. Le diamètre de 65,3 mm (205 mm de tour) et les 82 mm de haut du corps, eux, sont mesurés par toi. Les 20 mm de partie noire sont lus sur ta photo avec la règle, à 2 mm près. De la notice : pince de 6 mm, écrou de 19, axe de 13, 500 W, 32 000 tours, 1,3 kg.
- La taille des adaptateurs coudés des chargeurs, et la place des vis de l'arrêt d'urgence.
- La poussée du moteur : 60 % de son couple annoncé, et un frottement de 0,2.
- La raideur du contreplaqué : 6000 N/mm², une valeur courante.
