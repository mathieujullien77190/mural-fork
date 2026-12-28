# Guide parallèle

Un guide en bois, porté par la table et non par la scie. Il glisse sur deux rails alu, un devant la scie et un au bout de la table de sortie. Il traverse donc toute la table, et se bloque par **une molette sur le dessus à chaque bout**. Deux moteurs le placent.

> **Ne bouge le guide que lame arrêtée, scie débranchée ou lame descendue.** Rien n'empêche les moteurs de tourner pendant que la scie coupe : c'est à toi de l'arrêter d'abord. La carte ne commande jamais la scie (230 V).

> **Jamais essayé.** Rien de tout ça n'a été construit.

<!-- guide -->

## À enlever

Le guide et les rails d'origine se démontent : les nouveaux rails prennent leur place. Garde-les. **Vérifie sur ta scie que rien ne dépasse** du plateau devant et derrière une fois les rails retirés. Le couteau diviseur et le protecteur, eux, **restent en place**.

## Pièces

<!-- guide-pieces -->

Le bois du guide est dans la page **Découpe**, avec son repère.

## Monter

1. **Les poteaux B, C, H et I** montent plus haut que les autres. Les rails se serrent **contre leur face du dehors**, pas dessus : la longueur des poteaux ne compte plus. C'est cette face qui fait la précision : dégauchis-la bien, et aligne les poteaux à la règle avant de serrer le châssis.
2. **Les rails.** Deux vis M5 par poteau, à travers le bois, dans la fente basse du rail. Perce le poteau à **8 mm** pour des vis de 5, avec une rondelle large : le rail peut monter ou descendre de 1,5 mm. Règle son dessus **12 mm sous le plateau de la scie**, avec la règle posée sur le plateau et une cale de 12, puis serre.
3. **Les chariots.** Devant, une semelle et deux joues qui serrent le rail, celle du dedans plus courte pour passer au-dessus des poteaux : c'est lui qui tient le guide d'équerre. Colle du ruban glissant sur les faces qui frottent, et ponce jusqu'à ce que ça coulisse sans jeu. Derrière, une semelle seule : elle suit.
4. **Le guide.** Il est long : au milieu, il plie un peu si tu pousses fort dessus. Choisis ton chevron **le plus droit**, et repasse sa face de gauche à la dégauchisseuse. Il passe à 1 mm au-dessus de la table, sans la toucher.
5. **Les molettes.** La tige traverse le guide et le chariot, et se visse dans un écrou marteau glissé dans le rail. Serrer la molette plaque le tout sur le rail.
6. **Les courroies.** Une boucle par rail. Le chariot est pincé sur **un seul des deux brins**, sinon rien ne bouge.

## Rendre le guide parallèle

Scie débranchée. Mesure l'écart entre le guide et **la même dent**, devant puis derrière en tournant la lame à la main.

- Vise pareil devant et derrière, ou **0,1 mm de plus derrière**, au maximum.
- **Jamais refermé** vers l'arrière : la planche se coincerait et te reviendrait dessus.
- Pour corriger, décale un des deux contacts, puis relance la prise d'origine.

## Brancher

| Depuis | Vers la carte |
|---|---|
| Moteur de devant | **X-Motor** |
| Moteur de derrière | **Y1** |
| Contact de devant | fin de course X (`gpio.36`) |
| Contact de derrière | fin de course Y (`gpio.35`) |
| Câble 20 V | **POWER** 12-24V |

- **Ne débranche jamais un moteur sous tension** : le pilote peut griller.
- Interrupteurs des pilotes sur OFF (1/8 de pas).
- Les deux moteurs doivent pousser le guide **du même côté**. Essaie-les un par un, courroies retirées. À l'envers : retourne la fiche, courant coupé.
- Les câbles ne sont pas encore dessinés dans la vue 3D. Garde-les loin de la lame et du passage des planches.

## S'en servir

1. **Lame arrêtée**, desserre les deux molettes. Serrées, les moteurs forcent et perdent leur place.
2. Au démarrage, lance la prise d'origine (`$H`) : le guide va au bout droit et se remet parallèle.
3. Envoie la largeur voulue depuis le téléphone : `G21 G90 G0 X250` pour 250 mm.
4. **Serre les deux molettes**, devant puis derrière. Pour celle du fond, **fais le tour de la table**, jamais le bras au-dessus de la lame.
5. Contrôle au mètre avant la première coupe de la journée.

**Zéro, une seule fois :** coupe une chute, mesure-la. Trouvé 250,4 au lieu de 250 : envoie `G10 L20 P1 X250.4` sans rien bouger.

Sans courant, le guide reste utilisable à la main : desserre, pousse, mesure, serre.

## Le fichier `config.yaml`

Pour [FluidNC](http://wiki.fluidnc.com/), à installer depuis [son installateur](https://installer.fluidnc.com/). Il vaut pour une rallonge de droite de **80 cm** : une autre taille demande de changer `mpos_mm` et `max_travel_mm`.

<!-- config -->
