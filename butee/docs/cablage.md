# Câblage et programme

**Ce câblage n'a pas été essayé en vrai.** Tout débranché, et contrôle chaque fil avant d'allumer.

| Carte ESP32 | Va à |
|---|---|
| `26`, `27`, `25` | `STEP`, `DIR`, `EN` du pilote TMC2209 |
| `33` et `G` | contact de départ, sur ses bornes **fermées au repos** |
| `18`, `19`, `23`, `5`, `22` | `SCK`, `MISO`, `MOSI`, `SDA`, `RST` du lecteur RC522 |
| `3V3` et `G` | RC522, et `VIO` et `G` du pilote. **Jamais de 5 V sur le RC522** |
| `5V` et `G` | sortie de l'abaisseur, **réglée à 5 V au multimètre avant** de brancher la carte |

- **24 V** de la prise : vers l'abaisseur et vers `VM` du pilote, jamais ailleurs. Un condensateur de 100 µF, 35 V au moins, au ras de `VM` et `G`, patte marquée « − » sur `G` : à l'envers, il éclate.
- Pilote : `MS1` et `MS2` à `G`, 1/8 de pas. Courant réglé d'après la fiche de ton moteur.
- **Jamais débrancher ni brancher le moteur sous tension** : le pilote grille.
- L'USB et le 24 V **jamais ensemble** : débranche l'un avant l'autre.
- Le fil du contact coupé compte comme un arrêt : l'outil ne bouge plus.
- STOP, sur la page, arrête le bras par le programme. **Ce n'est pas un arrêt d’urgence** : en cas de doute, débranche.

## Le programme

Dans `butee/firmware`, pour PlatformIO, comme ton volet. Il compile, avec une doublure à la place de la bibliothèque du lecteur de puce ; jamais chargé sur une carte.

1. Charge-le par l'USB, 24 V débranché. Lis dans la console le **mot de passe du Wi-Fi**, tiré au sort la première fois.
2. Premier mouvement **sans le bras** : « Retour au départ » doit tourner vers le moteur ; appuie sur le contact à la main. À l'envers : `REVERSED`.
3. À chaque place : pose l'outil, dis à la page laquelle c'est, une seule fois, puis étalonne-la.

Il ne bouge que sur un appui, refuse une place inconnue ou une longueur hors de sa course, s'arrête si le téléphone se tait plus d'une seconde et demie, finit toujours vers la lame, pour que le jeu de la vis ne compte pas, et garde la mesure de chaque place.

La page du téléphone de la simulation est **celle de la carte** : seule la carte est simulée.
