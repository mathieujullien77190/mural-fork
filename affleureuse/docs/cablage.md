# Câblage

> **Le 230 V reste à part.** L'affleureuse se branche dans la prise de l'arrêt d'urgence, un appareil acheté tout fait. **Rien ne la relie à la carte** : la carte ne peut ni la lancer, ni l'arrêter.

| Depuis | Vers la carte | Rôle |
|---|---|---|
| Moteur de la butée, droite | **X-Motor** | Les deux tournent ensemble |
| Moteur de la butée, gauche | **Y1** | |
| Moteur de la hauteur | **Z-Motor** | |
| Contact de la butée, droite | fin de course X (`gpio.36`) | Zéro du bout droit |
| Contact de la butée, gauche | fin de course Y (`gpio.35`) | Zéro du bout gauche |
| Contact de la hauteur | fin de course Z (`gpio.34`) | Zéro de la hauteur |
| Plaque de zéro | **Probe**, broche `G` | Masse |
| Pince crocodile, sur la fraise | **Probe**, broche `S` (`gpio.22`) | Signal du zéro |
| Câble 20 V | **POWER** 12-24V | Alimentation |

- Interrupteurs des trois pilotes **sur OFF** (1/8 de pas), et même courant que la V1.
- **Ne débranche jamais un moteur sous tension** : le pilote peut griller.
- Chaque contact prend deux fils : signal (`S`) et masse (`G`), sur `NO` et `C`. Ils sont ouverts au repos, d'où `:low` dans les réglages.
- La broche `gpio.22` de la prise Probe est à **vérifier** sur le [plan officiel de la carte](https://github.com/makerbase-mks/MKS-DLC32/tree/main/MKS-DLC32-main/hardware). **N'utilise jamais sa broche 5V** pour la plaque.
- **Retire la pince crocodile avant** de rebrancher l'affleureuse.

## Le trajet des câbles

- La carte est **derrière** le caisson, dans une boîte ouverte seulement par-dessous et par des fentes : la sciure n'y tombe pas.
- Les trois moteurs et les trois contacts sont **fixes** : aucun de ces câbles ne plie.
- Seul le câble de l'affleureuse bouge, de 65 mm. Garde-le loin des vis.
- Les câbles des moteurs et des contacts sortent par les trous du dos et remontent sous la boîte.

## Si un moteur tourne à l'envers

Retourne sa fiche, **courant coupé**. Les deux moteurs de la butée doivent la faire reculer ensemble : essaie-les un par un, **désaccouplés**, avant la première prise d'origine.
