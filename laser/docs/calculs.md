# Calculs

<!-- mesures -->

Tout est calculé, rien n'est mesuré. Les poids et les raideurs des profilés sont ceux de versions légères courantes : reprends ceux de la fiche du tien.

## Pourquoi des courroies

Un laser **ne touche pas le bois** : rien ne pousse sur la tête. Les moteurs ne servent qu'à lancer et arrêter la machine. La courroie de 10 mm suffit largement, elle est légère, silencieuse, et ne craint pas la poussière.

- **Des roues motrices** glisseraient un peu à chaque départ, sur de la suie : la position se perd sans qu'on le voie.
- **Une crémaillère** a du jeu et demande de la graisse, qui colle la suie. Elle devient utile pour une **fraiseuse**, qui pousse dans le bois.
- **Une vis de 2 m** fouette dès qu'elle tourne vite.

## Les moteurs

Un moteur de 59 N·cm sous 2 A n'est pas utilisé à fond : les pilotes de cette carte chauffent au-delà de 1,2 A environ. J'ai compté **la moitié de la force restante** en mouvement. Malgré ça, il en reste plus d'un tiers de libre au démarrage le plus vif.

Un plus gros moteur demanderait d'autres pilotes, pour rien : la vitesse de coupe est fixée par le laser, pas par les moteurs.

## La finesse

- Un pas du moteur, divisé par 8, avance de **0,025 mm**. Le trait du laser fait environ 0,2 mm : ce n'est pas le moteur qui limite.
- Le longeron se creuse un peu sous la poutre. Sans effet ici : le laser reste au point sur plus que ça.
- La vraie limite, c'est **l'équerre du cadre**. 0,5 mm d'écart entre les diagonales donne environ 0,2 mm de travers sur une plaque.

## Les rails

Chariots à billes, et pas des roues en plastique : la poutre pèse sur 1 m de large avec un module lourd en avant. Les roues s'ovalisent quand la machine attend longtemps au même endroit.

## La fumée

Le caisson fait environ 1 100 litres. Avec 587 m³/h annoncés et la moitié perdue dans le bac et le tuyau, l'air est changé toutes les **15 secondes**. Les fentes de gauche sont plus grandes que le tuyau : le caisson reste en légère aspiration, la fumée ne sort pas par les joints.

## Ce qui n'est pas sûr

- **Taille, trous et prise du module** : estimés sur photo.
- **Distance de 40 mm** : annoncée, à vérifier par l'essai en pente. Trace un trait sur une planche inclinée : la bonne distance est là où il est le plus fin.
- **Profondeur de coupe** : chiffres du fabricant et [un essai indépendant](https://www.defaultinteractive.co.uk/), sur une machine plus petite.
- **Poids du capot**, donc force des vérins.
