# Câblage

> **Danger pour le servo.** La prise **TTL** sort du **12/24 V** sur sa broche `V`. N'y branche **que le fil de signal** du servo. Son fil rouge et son fil brun vont sur la prise **Probe**, qui donne du 5 V. Le fil rouge sur `V` grille le servo.

| Depuis | Vers la carte | Rôle |
|---|---|---|
| Moteur du montant, haut | **X-Motor** | Les deux tournent ensemble |
| Moteur du montant, bas | **Z-Motor** | |
| Moteur du feutre | **Y1** | |
| Contact du rail du haut | fin de course X (`gpio.36`) | Zéro du haut du montant |
| Contact du rail du bas | fin de course Z (`gpio.34`) | Zéro du bas du montant |
| Contact du montant | fin de course Y (`gpio.35`) | Zéro du feutre |
| Servo, fil orange | **TTL**, broche `S` (`gpio.32`) | Signal |
| Servo, fil rouge | **Probe**, broche `5V` | Alimentation 5 V |
| Servo, fil brun | **Probe**, broche `G` | Masse |
| Câble 20 V | **POWER** 12-24V | Alimentation |

- Les trois emplacements de pilotes sont pris : X, Y et Z. La carte est pleine.
- Interrupteurs des trois pilotes **sur OFF** (1/8 de pas), comme pour la V1. Courant : même réglage que la V1.
- **Ne débranche jamais un moteur sous tension** : le pilote peut griller.

## Pourquoi un moteur en haut et un en bas

Poussé seulement par le haut, le montant traîne du bas et penche. Avec deux moteurs et deux contacts, il se remet droit à chaque prise d'origine : chaque moteur s'arrête quand **son** contact est touché.

## Le trajet des câbles

- La carte est en bas, sur le montant : seul le câble d'alimentation traîne au sol.
- Le câble du moteur du haut monte derrière le montant et ne bouge pas.
- Le câble du servo pend en boucle depuis le milieu du montant. C'est le seul qui plie sans arrêt : prends-le souple.

## À vérifier

Les broches viennent de l'[exemple officiel pour cette carte](https://github.com/bdring/fluidnc-config-files/tree/main/official). Teste chaque contact **avant** de lancer un moteur : un contact mal lu, et le montant va cogner le bout du rail.
