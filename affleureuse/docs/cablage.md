# Câblage

**Le 230 V reste à part.** L'affleureuse garde son câble et sa prise d'origine. **Rien ne la relie à la carte** : la carte ne peut ni la lancer, ni l'arrêter.

## Le 230 V

Mur → arrêt d’urgence → multiprise → affleureuse, chargeur de la carte et chargeur du téléphone.

| Prise | Ce qui s'y branche |
|---|---|
| Au mur, prise avec terre et différentiel de 30 mA | La fiche de l'arrêt d'urgence. **C'est le seul câble qui sort de la table** |
| Au bout du câble de l'arrêt d'urgence | La fiche de la multiprise, dans le caisson, le long du côté droit |
| Multiprise, en haut | Le chargeur USB-C de la carte |
| Multiprise, au milieu | Un petit chargeur USB pour le téléphone |
| Multiprise, en bas | L'affleureuse |

- **Que des fiches** : n'ouvre rien, ne coupe et ne rallonge aucun de ces câbles.
- **La rallonge** se branche dans la fiche de l'arrêt d'urgence, **dans le caisson**, posée sur deux crochets. Elle sort par l'encoche sous le dos et s'enroule autour du rond, derrière, à droite quand tu regardes le dos. **Déroule-la entièrement avant de te servir de la table** : un câble enroulé chauffe.
- **La multiprise** est bloquée par deux serflex de 250 mm au moins, qui traversent le fond de la niche.
- L'aspirateur se branche **ailleurs** : trop puissant pour rester avec le reste.
- La niche s'ouvre sans outil : **débranche du mur avant**, chaque fois, et aspire la poussière dedans de temps en temps.
- Les câbles 230 V courent le long du côté droit et du dos, dans leurs crochets, **loin de la fraise et des vis**. N'en laisse aucun pendre au milieu.

## La carte

| Depuis | Vers la carte | Rôle |
|---|---|---|
| Moteur de la butée, droite | **X-Motor** | Les deux tournent ensemble |
| Moteur de la butée, gauche | **Y1** | |
| Moteur de la hauteur | **Z-Motor** | |
| Contact de la butée, droite | fin de course X (`gpio.36`) | Zéro du bout droit |
| Contact de la butée, gauche | fin de course Y (`gpio.35`) | Zéro du bout gauche |
| Contact de la hauteur | fin de course Z (`gpio.34`) | Zéro de la hauteur |
| Plaque et pince de zéro | **Probe** : plaque sur `G`, pince de la fraise sur `S` (`gpio.22`) | Zéro de la fraise |
| Contacts du blocage, les deux ensemble | **I2C** : blanc sur `SCL` (`gpio.4`), noir sur `G` | Dit à l'application que la butée est bloquée |
| Câble 20 V | **POWER** 12-24V | Alimentation |

## Fil par fil

Comme dans la vue 3D. Pour les moteurs, de gauche à droite sur la prise de la carte, prises des moteurs en haut :

| Câble | Fils, dans l'ordre |
|---|---|
| Moteurs | noir `2B`, vert `2A`, rouge `1A`, bleu `1B` |
| Contacts du zéro | Trois fils : blanc sur `S`, noir sur `G`, rouge sur `5V` |
| Contacts du blocage | **Deux fils seulement** : blanc sur `SCL`, noir sur `G`. **Enlève le rouge** |
| Zéro | bleu sur `S` (pince) : en vrai, un fil blanc repéré au ruban bleu ; noir sur `G` (plaque). La broche `5V` reste **vide** |

Moteurs, contacts et zéro : des **fils fins sans gaine**, torsadés ensemble. C'est du 20 V au plus, ça suffit. **Le 230 V, lui, garde toujours sa gaine** : ne l'enlève jamais.

**Les couleurs de tes câbles peuvent être différentes** : fie-toi aux broches. Pour trouver les deux fils d'une même bobine, touche-les ensemble, moteur débranché : l'axe devient plus dur à tourner.

## À savoir

- Interrupteurs des trois pilotes **sur OFF** (1/8 de pas), et même courant que la V1.
- **Ne débranche jamais un moteur sous tension** : le pilote peut griller.
- Chaque contact a trois fils : signal (`S`), masse (`G`) et 5 V. Le contact lui-même n'a besoin que des deux premiers ; il est ouvert au repos, d'où `:low` dans les réglages.

> **Teste chaque contact au multimètre avant de le brancher sur la carte.** L'annonce ne dit pas où va le fil rouge sur son circuit. Le rouge ne doit **jamais** toucher le noir ni le blanc, ni au repos, ni appuyé. S'il en touche un, sors le rouge de la fiche côté carte et isole son bout : le 5 V ferait un court-circuit, ou grillerait l'entrée de la carte. Le contact marche très bien sans lui. Vérifie aussi l'ordre des trois fils dans la fiche : `5V`, `G`, `S` sur la carte.

> **Contacts du blocage : jamais de fil rouge, et `SDA` reste vide.** La broche `SCL` va directement au processeur, sans protection : du 5 V la grillerait. Sur la prise I2C, l'ordre est `3V3`, `G`, `SDA`, `SCL` : `SDA` est **entre** tes deux fils, elle sert au démarrage de la carte. Un fil dessus par erreur, et la carte ne démarre plus. **Lis les noms sur la carte**, et branche courant coupé.

- La broche `gpio.22` de la prise Probe est à **vérifier** sur le [plan officiel de la carte](https://github.com/makerbase-mks/MKS-DLC32/tree/main/MKS-DLC32-main/hardware). **N'utilise jamais sa broche 5V** pour la plaque.
- **Retire la pince crocodile avant** de rebrancher l'affleureuse.

## Le trajet des câbles

- La carte est **dans une niche**, rentrée dans le dos du caisson. Son couvercle, au ras, tient **en force** : tire-le par son trou, un doigt suffit. Une cloison la sépare du 230 V. La niche est ouverte seulement par-dessous, par le côté et par des fentes : peu de sciure y entre.
- Les trois moteurs et les trois contacts du zéro sont **fixes** : aucun de ces câbles ne plie.
- **Contacts du blocage** : ils suivent la butée. Leurs câbles restent **dessus**, à travers un trou de 5 mm dans chaque équerre. Celui de gauche traverse aussi le carter d'aspiration, tout au fond : **bien tendu et collé contre la semelle**, sur toute la traversée, pour que rien ne pende du côté de la fraise. **Deux connecteurs à levier**, collés contre le dos de la butée, à droite du carter, entrées vers l'arrière, **à côté de la rainure du protecteur, jamais dessus** : sa vis y coulisse : les trois blancs dans l'un, les trois noirs dans l'autre. Leviers dehors, pour pouvoir les ouvrir. Enfile les fils par leur bout coupé, la fiche ne passe pas.
- **Deux fils seulement** en repartent : prends-les dans ce qui reste du câble de droite. Colle-les au bord de la semelle, derrière. Ils vont **tout droit** à un trou de 4 mm du plateau, et y **coulissent** : quand la butée recule, le fil en trop redescend dans la niche et y pend en U. De là, ils vont à la prise **I2C** par deux fils Dupont. Longueur : butée tout devant, il doit rester un petit U dans la niche ; colle les fils juste après lui, pour que rien ne tire sur la prise. Ponce bien les bords du trou. Si le fil ne redescend pas tout seul, enfile un petit écrou sur le U : son poids le tire.
- **Les crochets sont en bois**, collés dans l'armature. **Ouverts** pour le 230 V : ses fiches sont trop grosses, donc tu poses le câble dedans. Il n'y en a plus que pour ces câbles-là.
- **Les petits U** tiennent tous les autres câbles contre les parois : bois de 3 mm, **une seule taille**, 44 × 11 mm, avec au milieu un creux de 24 mm de large et 6,5 mm de profondeur. Il en faut **20**. Coupe-les dans une chute : ils ne sont pas dans la découpe. Pose les câbles, puis colle les deux pattes par-dessus.
- **Un U juste avant et un juste après chaque angle**, sinon les fils coupent le coin.
- **Fils du zéro** : contre le fond, puis ils se séparent. Les deux **montent contre le fond**, à gauche, dans les mêmes U ; le bleu passe par-dessus les deux câbles de la butée. En haut, le **bleu** suit le **dessous du plateau**, tout droit vers l'avant, jusqu'au support de sa pince. Le **noir** s'arrête avant, et pend.
- **Câbles de la butée, à gauche** : contre le fond, jusqu'à la descente.
- **Câbles de la butée, à droite** : ils montent, se posent **sur le dessus de la niche**, sans U, et rejoignent les autres dans la descente. Pose-les avant le plateau.
- **La descente**, contre le fond, juste à gauche de la niche : les cinq câbles y sont côte à côte, dans les mêmes U.
- **Comment marche le zéro :** la plaque et la fraise sont les deux bouts d'un interrupteur.

  | Fil | Un bout | L'autre bout |
  |---|---|---|
  | Noir | Serré dans une **pince crocodile**, à mettre sur le bout de la vis de la **plaque**, sous le protecteur | Broche `G` de la prise **Probe** |
  | Bleu | Serré dans une **pince crocodile**, à mettre sur la queue de la **fraise** | Broche `S` de la prise **Probe** |

  Les deux pinces ne servent que pendant le réglage. Le reste du temps, la bleue est pincée sur une languette de bois, **sous la table, à gauche de la fraise** : tu l'attrapes par l'ouverture de devant et tu pinces la queue de la fraise. **Remets-la sur sa languette avant de rebrancher l'affleureuse** : son fil ne doit jamais pendre près de la fraise. Quand la fraise monte et touche la plaque, le courant passe : la carte sait que la pointe est au ras de la table, et s'arrête.
- Les câbles du moteur et du contact de la **hauteur** passent dans les deux trous de la languette, en bas du dos du module, avant d'aller à la niche.
- **Tous les câbles entrent dans la niche au même endroit**, par une fente en bas de son côté gauche. Ils montent le long de ce mur, devant la tablette : rien ne passe devant la carte.
- **Le fil en trop** va sur la tablette au-dessus de la carte : les câbles des moteurs et des contacts font 1 m, il en reste presque toujours. Enroule-le là, puis fais redescendre chaque câble par **son encoche**, au bord de la tablette, jusqu'à sa prise : il y en a sept, une par câble. **Ne coupe rien.** Le couvercle ferme le tout.
- **Les serflex des câbles** : tous passent par des trous de 5 mm. Deux dans le mur, autour des câbles qui montent, en bas et sous la tablette ; deux pour le rouleau du câble 20 V ; deux pour celui de l'affleureuse. Ne serre pas fort. Les six trous du fond, au-dessus de la tablette, restent libres, si tu en veux d'autres.
- **Fils du zéro :** le **noir** quitte le fond après son dernier petit U, **pend sous la table** et ressort par un trou de 3 mm du plateau, derrière à gauche, derrière la butée. Sa pince reste couchée au bord : elle ne passe pas dans le trou. Pour t'en servir, **tire dessus** et pince la vis de la plaque ; après, lâche-le, il redescend tout seul. Rien à enrouler. Laisse environ 50 cm de mou. Le **bleu** passe sous le plateau, sort par le trou du support de la pince et fait une courte boucle : juste de quoi atteindre la fraise, pas plus. Un point de colle dans le trou l'empêche de glisser.
- **Câble du téléphone** : une **prise USB-C** est encastrée dans le plateau, en face du téléphone, derrière la butée : même reculée à fond, elle ne passe jamais dessus. Son petit câble descend dans la niche, jusqu'au chargeur. Dessus, un câble de 50 cm va au téléphone et suit la butée. **Laisse-le branché dans la prise**, ou couvre-la : elle regarde vers le haut, et la sciure y entrerait.
- **Le câble de l'affleureuse** fait 1,80 m, il en faut environ 60 cm. Roule le reste **devant la niche**, à droite du module, en deux couches, sans serrer les tours, et tiens-le par **deux serflex** dans ses quatre trous. Passe ces serflex avant de rouler le câble 20 V, derrière. Entre l'affleureuse et le rouleau, laisse une boucle d'environ 40 cm : l'affleureuse monte et descend. Elle ne traîne pas sur l'établi et reste loin des vis. Le bout repart sous la niche, puis monte dedans, jusqu'à la prise du bas.
- **Le câble 20 V** passe par le trou de la cloison. Il fait 2 m et il en faut moins de 30 cm : roule le reste contre le fond, côté chargeur, et tiens-le par **deux serflex**, un de chaque côté, dans ses quatre trous.

## Si un moteur tourne à l'envers

Retourne sa fiche, **courant coupé**. Les deux moteurs de la butée doivent la faire reculer ensemble : essaie-les un par un, **désaccouplés**, avant la première prise d'origine.
