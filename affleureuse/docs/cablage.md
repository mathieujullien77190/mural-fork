# Câblage

> **Le 230 V reste à part.** L'affleureuse garde son câble et sa prise d'origine. **Rien ne la relie à la carte** : la carte ne peut ni la lancer, ni l'arrêter.

| Depuis | Vers la carte | Rôle |
|---|---|---|
| Moteur de la butée, droite | **X-Motor** | Les deux tournent ensemble |
| Moteur de la butée, gauche | **Y1** | |
| Moteur de la hauteur | **Z-Motor** | |
| Contact de la butée, droite | fin de course X (`gpio.36`) | Zéro du bout droit |
| Contact de la butée, gauche | fin de course Y (`gpio.35`) | Zéro du bout gauche |
| Contact de la hauteur | fin de course Z (`gpio.34`) | Zéro de la hauteur |
| Plaque et pince de zéro | **Probe** : plaque sur `G`, pince de la fraise sur `S` (`gpio.22`) | Zéro de la fraise |
| Câble 20 V | **POWER** 12-24V | Alimentation |

## Fil par fil

Comme dans la vue 3D. Pour les moteurs, de gauche à droite sur la prise de la carte, prises des moteurs en haut :

| Câble | Fils, dans l'ordre |
|---|---|
| Moteurs | noir `2B`, vert `2A`, rouge `1A`, bleu `1B` |
| Contacts | bleu sur `S`, noir sur `G`. La troisième broche reste **vide** |
| Zéro | bleu sur `S` (pince), noir sur `G` (plaque). La broche `5V` reste **vide** |

**Les couleurs de tes câbles peuvent être différentes** : fie-toi aux broches. Pour trouver les deux fils d'une même bobine, touche-les ensemble, moteur débranché : l'axe devient plus dur à tourner.

## À savoir

- Interrupteurs des trois pilotes **sur OFF** (1/8 de pas), et même courant que la V1.
- **Ne débranche jamais un moteur sous tension** : le pilote peut griller.
- Chaque contact prend deux fils : signal (`S`) et masse (`G`), sur `NO` et `C`. Ils sont ouverts au repos, d'où `:low` dans les réglages.
- La broche `gpio.22` de la prise Probe est à **vérifier** sur le [plan officiel de la carte](https://github.com/makerbase-mks/MKS-DLC32/tree/main/MKS-DLC32-main/hardware). **N'utilise jamais sa broche 5V** pour la plaque.
- **Retire la pince crocodile avant** de rebrancher l'affleureuse.

## Le trajet des câbles

- La carte est **derrière** le caisson, dans une boîte ouverte seulement par-dessous et par des fentes : la sciure n'y tombe pas.
- Les trois moteurs et les trois contacts sont **fixes** : aucun de ces câbles ne plie.
- Le câble de zéro reste enroulé derrière la table, avec sa plaque et sa pince : déroule-le pour faire le zéro.
- Seul le câble de l'affleureuse bouge, de 60 mm. Il sort derrière, par l'encoche au bas du dos, à l'écart des câbles de la carte. Garde-le loin des vis.
- Les câbles des moteurs et des contacts sortent par les trous du dos et remontent sous la boîte.

## Si un moteur tourne à l'envers

Retourne sa fiche, **courant coupé**. Les deux moteurs de la butée doivent la faire reculer ensemble : essaie-les un par un, **désaccouplés**, avant la première prise d'origine.
