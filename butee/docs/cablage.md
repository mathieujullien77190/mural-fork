# Câblage et programme

**Ce câblage n'a pas été essayé en vrai.** Tout débranché, et contrôle chaque fil avant d'allumer.

La carte est la **MKS DLC32 V2.1**, la même que la table d'affleureuse. Tout se branche par ses prises.

| Prise de la carte | Reçoit |
|---|---|
| **POWER** 12-24V | la **fiche en L** de la rallonge du bloc 24 V, par la fente sous la boîte, le fil vers la droite |
| **X-Motor** | le moteur : noir `2B`, vert `2A`, rouge `1A`, bleu `1B` |
| **X**, à droite | le contact de départ : blanc sur `S`, noir sur `G`. `5V` reste **vide** |
| Place **X** | le pilote TMC2209, son dissipateur collé dessus |

- **Ne branche jamais rien sur sa prise TTL** : sa broche V sort du 24 V.
- **Jamais de 5 V sur `S`** du contact : elle va au processeur.
- **Le sens du pilote** : `EN` en face de `EN`, lu sur la carte et sur le pilote. À l'envers, il grille.
- Interrupteurs de la place X **sur OFF** : 1/8 de pas. Courant réglé d'après la fiche de ton moteur.
- **Le contact doit être fermé au repos.** Ceux du lot sont ouverts au repos sur leur fiche : soude le blanc et le noir sur ses pattes `C` et `NC`, sous son circuit. Au multimètre, ça sonne au repos, plus rien appuyé. Ainsi, un fil coupé compte comme un arrêt.
- **Les couleurs de tes câbles peuvent être différentes** : fie-toi aux broches. Deux fils d'une même bobine qui se touchent, moteur débranché : l'axe devient plus dur à tourner.
- **Jamais débrancher ni brancher le moteur sous tension** : le pilote grille.
- L'USB et le 24 V **jamais ensemble** : débranche l'un avant l'autre.
- Quand tu branches le 24 V, le moteur peut se bloquer un court instant, avant que le programme ne démarre. Il ne doit pas tourner.
- STOP, sur la page, arrête le bras par le programme. **Ce n'est pas un arrêt d’urgence** : en cas de doute, débranche.

## Ce que la carte a déjà

Lu sur son [plan officiel](https://github.com/makerbase-mks/MKS-DLC32/tree/main/MKS-DLC32-main/hardware), pas essayé :

- un **condensateur** au pied de chaque pilote, contre les à-coups du moteur ;
- un **fusible** et des protections à l'entrée, et son propre 5 V ;
- une résistance et un petit condensateur sur la prise du contact, contre les parasites.

Rien à ajouter, et rien à souder sur la carte.

## Le programme

Dans `butee/firmware`, pour PlatformIO, comme ton volet. Il compile ; jamais chargé sur une carte. Broches de la carte, déjà câblées dessus : `21`, `16` et `17` vers la puce qui commande le pilote, `36` pour le contact.

1. **24 V débranché**, charge-le par l'USB : sa prise est au-dessus de la fente, sous la boîte. Lis dans la console le **mot de passe du Wi-Fi**, tiré au sort la première fois. Débranche l'USB avant de remettre le 24 V. Il remplace le programme d'origine de la carte.
2. Premier mouvement **sans le bras** : « C'est fait » doit d'abord tourner vers le moteur ; appuie sur le contact à la main. À l'envers : `REVERSED`.
3. À chaque place : règle une longueur, puis étalonne-la, une seule fois.

Il ne bouge que sur un appui, refuse une longueur hors de sa course, s'arrête si le téléphone se tait plus d'une seconde et demie, finit toujours vers la lame, pour que le jeu de la vis ne compte pas, et garde la mesure de chaque place.

La page du téléphone de la simulation est **celle de la carte** : seule la carte est simulée.
