# Câblage

> **Danger pour le servo.** La prise **TTL** sort du **12/24 V** sur sa broche `V`. N'y branche **jamais** le fil rouge du servo : il va sur la prise **Probe**, qui donne du 5 V. Seul le fil orange, le signal, va sur la prise TTL, broche `S`. C'est le même branchement que la V1.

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
- La carte est dans une **coque** en bois, ouverte devant. Deux **peignes** gardent les câbles droits et parallèles, une fente par câble : une secousse tire sur le peigne, pas sur la prise. Rien ne doit toucher les pilotes, ils chauffent.
- **Tout passe devant**, rien derrière le montant ni les rails.
- Les contacts des rails sont vissés **sur les chariots** : leurs fils suivent la machine. Chacun touche une butée au bout gauche de son rail.
- Chaque contact prend deux fils : signal (`S`) et masse (`G`), sur les bornes `NO` et `C`. La troisième broche reste vide. Ceux de la liste sont **ouverts au repos** : appuyé, le signal tombe à la masse, d'où `:low` dans les réglages. S'il se lit à l'envers dans FluidNC, retire `:low`.
- Le moteur du haut a sa prise tournée vers le plafond, celui du bas vers le sol.
- Le câble du moteur du haut monte **devant le feutre**, tendu entre deux bras de bois. Il ne bouge pas. Les fils du contact du haut et du contact du feutre montent à côté.
- Le câble du servo a 3 fils : 5 V, masse et signal. Il monte à côté du premier, attaché aux mêmes bras, puis **pend devant**, accroché à une potence. C'est le seul qui plie sans arrêt : prends-le souple.
- Il fait environ 5 m. Prends du 0,5 mm² pour le 5 V et la masse : plus fin, le servo manquerait de tension.

## À vérifier

Les broches viennent de l'[exemple officiel pour cette carte](https://github.com/bdring/fluidnc-config-files/tree/main/official). Teste chaque contact **avant** de lancer un moteur : un contact mal lu, et le montant va cogner le bout du rail.

Le numéro de la broche `S` (`gpio.32`) n'a pas été essayé avec un servo dans FluidNC. Vérifie-le sur le [plan officiel de la carte V2.1](https://github.com/makerbase-mks/MKS-DLC32/tree/main/MKS-DLC32-main/hardware), et mesure au multimètre le 5 V de la prise Probe **avant** d'y mettre le servo.
