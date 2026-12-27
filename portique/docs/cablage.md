# Câblage

> **Danger pour les servos.** La prise **TTL** sort du **12/24 V** sur sa broche `V`. N'y branche **aucun servo** : ils vont sur **EXP1**. Règle aussi le module 5 V au multimètre **avant** d'y brancher les servos.

| Depuis | Vers la carte | Rôle |
|---|---|---|
| Moteur du montant, haut | **X-Motor** | Les deux tournent ensemble |
| Moteur du montant, bas | **Z-Motor** | |
| Moteur des feutres | **Y1** | |
| Contact du rail du haut | fin de course X (`gpio.36`) | Zéro du haut du montant |
| Contact du rail du bas | fin de course Z (`gpio.34`) | Zéro du bas du montant |
| Contact du montant | fin de course Y (`gpio.35`) | Zéro des feutres |
| Servo 1 (gauche), fil orange | **EXP1**, `IO25` (`gpio.25`) | Signal |
| Servo 2 (haut), fil orange | **EXP1**, `IO26` (`gpio.26`) | Signal |
| Servo 3 (droite), fil orange | **EXP1**, `IO27` (`gpio.27`) | Signal |
| Servo 4 (bas), fil orange | **EXP1**, `IO33` (`gpio.33`) | Signal |
| Les 4 fils rouges | **Module 5 V**, sortie `+` | Alimentation des servos |
| Les 4 fils bruns | **Module 5 V**, sortie `−` | Masse |
| Module 5 V, entrée | bornes **12/24V** `+` et `−` de la carte | 20 V vers 5 V |
| Module 5 V, sortie `−` | **EXP1**, `GND` | Masse commune, obligatoire |
| Câble 20 V | **POWER** 12-24V | Alimentation |

- Les trois emplacements de pilotes sont pris : X, Y et Z. La carte est pleine.
- Interrupteurs des trois pilotes **sur OFF** (1/8 de pas), comme pour la V1. Courant : même réglage que la V1.
- **Ne débranche jamais un moteur sous tension** : le pilote peut griller.

## Pourquoi un moteur en haut et un en bas

Poussé seulement par le haut, le montant traîne du bas et penche. Avec deux moteurs et deux contacts, il se remet droit à chaque prise d'origine : chaque moteur s'arrête quand **son** contact est touché.

## Pourquoi un module 5 V à part

Un servo bloqué peut demander plus d'un demi-ampère. Le 5 V de la carte fait déjà tourner la carte : à quatre servos, elle risque de redémarrer en plein dessin. Un module abaisseur de **3 A au moins**, réglé sur 5 V et acceptant 24 V en entrée, évite ça.

## Le trajet des câbles

- La carte est en bas, sur le montant : seul le câble d'alimentation traîne au sol.
- **Tout passe devant**, rien derrière le montant ni les rails.
- Le câble du moteur du haut monte **devant les feutres**, tendu entre deux bras de bois. Il ne bouge pas.
- Le câble des servos a 6 fils : 5 V, masse et 4 signaux. Il monte à côté du premier, attaché aux mêmes bras, puis **pend devant**, accroché à une potence. C'est le seul qui plie sans arrêt : prends-le souple.
- Il fait environ 6 m. Prends du 0,5 mm² pour le 5 V et la masse : plus fin, les servos manqueraient de tension.

## À vérifier

Les broches viennent de l'[exemple officiel pour cette carte](https://github.com/bdring/fluidnc-config-files/tree/main/official). Teste chaque contact **avant** de lancer un moteur : un contact mal lu, et le montant va cogner le bout du rail.

Les broches d'**EXP1** viennent du [plan officiel de la carte V2.1](https://github.com/makerbase-mks/MKS-DLC32/tree/main/MKS-DLC32-main/hardware). C'est la prise de l'écran d'origine : elle doit être libre. Repère `GND` et `5V` au multimètre avant tout branchement, et essaie **un** servo d'abord.
