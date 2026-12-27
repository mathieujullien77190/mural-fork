# Câblage

Brochage relevé sur le [plan officiel de la carte MKS DLC32 V2.1](https://github.com/makerbase-mks/MKS-DLC32) et dans le programme de Mural (`src/board.h`).

> **Danger pour le servo.** La prise **TTL** sort du **12/24 V** sur sa broche `V`. N'y branche **que le fil de signal** du servo. Son fil rouge et son fil brun vont sur la prise **Probe**, qui donne du 5 V. Le fil rouge sur `V` grille le servo.

## Fil par fil

| Depuis | Vers la carte | Rôle |
|---|---|---|
| Servo, fil orange | **TTL**, broche `S` | Signal |
| Servo, fil rouge | **Probe**, broche `5V` | Alimentation 5 V |
| Servo, fil brun | **Probe**, broche `G` | Masse |
| Écran `VCC` | **I2C**, broche `3V3` | Alimentation 3,3 V |
| Écran `GND` | **I2C**, broche `G` | Masse |
| Écran `SDA` | **I2C**, broche `SDA` | Données |
| Écran `SCL` | **I2C**, broche `SCL` | Horloge |
| Moteur gauche | **X-Motor** | |
| Moteur droit | **Z-Motor** | |
| Câble USB-C → rond 5,5 × 2,1 mm | **POWER** 12-24V | Alimentation |

- **Suis les noms, pas l'ordre.** Sur la carte, la prise I2C est dans l'ordre 3V3, G, SDA, SCL. Beaucoup d'écrans sont dans un autre ordre (souvent GND, VCC, SCL, SDA).
- **Où sont les prises**, prises d'alimentation vers toi : X-Motor en haut à gauche ; Z-Motor quatrième en haut ; TTL tout en haut à droite ; I2C et Probe juste dessous, côte à côte. Tous les fils sont dessinés dans la vue 3D : cache le capot, survole un fil pour lire sa broche.
- La broche `S` de la prise Probe reste libre.
- L'emplacement Y et les prises Y1, Y2 restent vides.

## Avant d'allumer

1. Interrupteurs des pilotes X et Z : **tous sur OFF** (1/8 de pas, ce que le programme attend).
2. Pilotes dans le bon sens, sur X et Z.
3. Multimètre : pas de court-circuit entre le `+` et le `−` de l'alimentation, 5 V entre `5V` et `G` de la prise Probe **avant** d'y mettre le servo.
4. Une carte micro SD est en place. Sans elle, l'écran affiche `NO CARD` et rien ne démarre.

**Ne débranche jamais un moteur sous tension** : le pilote peut griller.

## Régler le courant des moteurs

Chaque pilote a une petite vis. On mesure la tension **Vref** entre cette vis et la masse, carte allumée.

- Le programme de l'autre carte de Mural règle les mêmes moteurs à **0,707 A**. Avec un TMC2209 courant (résistances `R110`), cela donne **Vref = 1,0 V**.
- Commence à **0,8 V**. Monte jusqu'à 1,0 V si les moteurs sautent des pas.
- Les résistances de ton pilote portent un autre chiffre que `R110` ? Cherche sa formule dans la notice du vendeur.
- Un moteur tiède ou chaud est normal. Trop chaud pour y laisser la main : baisse.

Prends un tournevis isolé : s'il glisse, il peut faire un court-circuit.

## Un moteur tourne à l'envers

L'auteur note dans son code que le sens n'a pas été vérifié sur cette carte. Si une courroie sort au lieu de rentrer : éteins tout, puis échange les deux fils d'une même bobine sur ce moteur (`2A` et `2B`).
