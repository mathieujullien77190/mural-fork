# Comment ça marche

Rien à calculer toi-même : la page **Mon mur** fait tout. Voici l'idée, sans formules.

## Deux ficelles, un point

Le robot pend à deux courroies. Une longueur à gauche et une longueur à droite donnent **un seul endroit** possible sur le mur. Pour tracer un trait, le programme calcule sans arrêt les deux longueurs et fait tourner les moteurs. Un tour de poulie déroule environ 32 mm, découpés en 1600 pas : un pas fait 0,02 mm.

## Où ça s'accroche

La page **Simulation** montre tout ça en mouvement. Quatre points, deux de chaque côté :

- **Le clou**, dans le mur. Il ne bouge jamais. La boucle en bois, au bout de la courroie, s'enfile dessus.
- **La poulie**, sur le moteur. Elle avale la courroie pour monter, la rend pour descendre.

Rien d'autre ne tient le robot. La courroie ne s'enroule pas dedans : elle fait un tour de poulie et le bout en trop pend à côté. Les deux petites vis sur les ailes ne servent qu'au démarrage, avant d'accrocher les boucles aux clous.

## Pourquoi il penche

Au milieu du mur, le robot est droit. Sur un côté, une courroie tire plus que l'autre et il s'incline, comme un cadre accroché de travers. Le stylo se décale alors un peu. Le programme connaît cette inclinaison et corrige.

Il cherche la position où tout s'équilibre : tension à gauche, tension à droite et poids. C'est aussi la position où le robot est **le plus bas possible**. `npm run check` vérifie que les deux façons de calculer donnent le même angle.

Les fortes inclinaisons dans les coins du bas sont donc normales.

## Pourquoi des marges

Tout en haut, les courroies sont presque à plat et tirent très fort. Tout au bord, l'une des deux ne tient presque plus rien. Le programme d'origine laisse donc un quart de la distance entre clous en haut, et un cinquième de chaque côté.

Ici, les marges sont réduites à **15 % en haut et 15 % de chaque côté** : le dessin monte plus haut et s'étale plus. Les courroies tirent environ une fois et demie plus fort en haut, et le robot penche plus dans les coins. Il faut les mettre aussi dans le programme : page **Logiciel**, « Marges réduites ».

## Ce qui compte vraiment

Du plus important au moins important, pour toi :

1. **La distance entre clous**, mesurée au millimètre.
2. **Le diamètre de poulie**, réglé par la calibration.
3. **Le point d'équilibre** du robot, là où il tient sur le tranchant d'une règle.

Le **poids** ne change presque rien : plus lourd, le robot tire plus sur les courroies, mais elles gardent les mêmes angles.

## Le point d'équilibre

Le programme le suppose 10 mm sous la ligne des poulies. Mon estimation pour le robot en bois est plutôt vers 20 à 27 mm, mais elle repose sur des masses supposées. Je trouve un écart du même genre pour le robot imprimé : l'auteur a peut-être réglé cette valeur à l'essai.

Donc **ne change rien d'avance**. Une fois monté, trace un grand rectangle. S'il est déformé alors que les points 1 et 2 sont bons, mesure le point d'équilibre et compare dans **Mon mur**. La valeur à changer est `axesToCenterOfMass` dans `src/movement.h`, puis il faut recompiler.

## Pour aller plus loin

Les formules complètes sont dans [KinematicModel.md](https://github.com/nikivanov/mural/blob/main/KinematicModel.md). Ici, elles sont dans `courroies/src/calc/kinematics.ts`.
