# Achats

**Projet d'origine :** [page d'achat officielle, version MKS DLC32](https://getmural.me/bom_mks_dlc32.html) (liens Amazon affiliés de l'auteur) · [liste des pièces sur GitHub](https://github.com/nikivanov/mural/blob/main/BOM.md#mks-dlc32-only). Le tableau ci-dessous est adapté à la version bois.

| | |
|---|---|
| **Total à payer**, lots complets | **317,19 €** |
| **Total utilisé**, si on pouvait acheter pile le bon nombre | **180,49 €** |
| Pièces en trop, qui te restent | 136,70 € |

« Utilisé » est un calcul : 2 moteurs sur un lot de 5 comptent pour 2/5 du prix. Pour les feutres, il compte seulement les 3 noirs.

Livraison gratuite pour une première commande ou avec Prime. Tout est sur Amazon. Chaque prix est celui de la ligne entière : le lot complet, ou toutes les boîtes à prendre. **Clique sur une ligne** pour le détail et ce qu'il faut vérifier à la réception.

Rien ne bloque la commande. Les repères orange signalent ce qui peut poser problème. Déjà en stock : contreplaqué de 3 mm, colle à bois, colle cyanoacrylate, 2 clous ou vis pour accrocher les courroies (tête de moins de 11 mm ; en placo, une fixation prévue pour).

<div class="buy head"><span>Pièce</span><span>Produit</span><span>Prix</span><span>Livraison</span></div>

<details>
<summary class="buy"><b>Moteurs NEMA 17 (2)</b><span><a href="https://www.amazon.fr/dp/B0GWR5SVWS">TECKZOON 17HS4023, lot de 5</a></span><span>45,99 €<small>utilisé : 18,40 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** corps de 23 mm, axe de 5 mm, connecteur sur le moteur, trous assez profonds pour les vis M3 × 25. Aucun avis client.

**À la réception :**
- Axe de 5 mm, long d'au moins 19 mm : le plan dit 21 mm, une autre image 25 mm. Corps de 22 à 24 mm.
- Prise du câble, côté carte : 4 broches au pas de 2,5 mm, la fiche ne le dit pas. Essaie-la dans `X-Motor` dès la réception.
- Une vis M3 × 25 passée dans la plaque des moteurs doit serrer sans toucher le fond.
- Au multimètre, câble branché sur le moteur seul : deux paires de fils à environ 3 à 3,6 Ω. Une paire va sur `1A` et `1B`, l'autre sur `2A` et `2B`. Sinon, déplace les fils dans la fiche.
- Câble de 1 m : ne le coupe pas, il s'enroule sous le capot. Garde le réglage de la page **Câblage** (Vref 0,8 V, puis 1,0 V au plus).

</details>

<details>
<summary class="buy"><b>Carte MKS DLC32 V2.1 (1)</b><span><a href="https://www.amazon.fr/dp/B0FP58HCMG">Ausi, carte MKS DLC32 V2.1</a> <mark>Version à vérifier</mark></span><span>25,99 €<small>utilisé : 25,99 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** bonnes prises, câble USB fourni, 4,3/5. Un acheteur l'a prise pour ce même robot et la trouve bien fabriquée. Il en restait 3.

**À la réception :**
- **Lis la version imprimée sur la carte.** V2.1 : c'est la bonne. V2.2 : cet acheteur l'a reçue et ne voit que de petits changements ; compare bien les noms des broches avant de brancher. V2.0 ou moins : renvoie-la.
- Noms des broches identiques à la page **Câblage**, surtout les prises TTL, Probe et I2C.
- Antenne Wi-Fi branchée, collée loin des poulies, des courroies et du tube du stylo.
- Le boîtier de la fiche n'est pas toujours livré : le robot n'en a pas besoin.

</details>

<details>
<summary class="buy"><b>Pilotes TMC2209 (2)</b><span><a href="https://www.amazon.fr/dp/B09FPWS5J6">MKS TMC2209 V2.0, lot de 5</a></span><span>29,79 €<small>utilisé : 11,92 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** même marque que la carte, noms des broches imprimés, 3 pilotes de rechange.

**À la réception :**
- `R110` marqué sur les deux grosses résistances. Sinon, le réglage Vref de la page **Câblage** ne vaut plus.
- **Ne monte pas ses dissipateurs** : 13,3 mm de haut, le capot ne ferme pas. Prends les bas, ligne suivante.
- Compare les noms des broches du pilote et de la carte. À l'envers, il grille.

</details>

<details>
<summary class="buy"><b>Dissipateurs bas (2)</b><span><a href="https://www.amazon.fr/dp/B0CM8MGT7Z">QUARKZMAN 9 × 9 × 5 mm, lot de 20</a></span><span>7,89 €<small>utilisé : 0,79 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** 5 mm de haut, adhésif déjà posé.

**Au montage :** colle-le au centre du pilote, **sans toucher ni les broches ni la petite vis** : il ferait un court-circuit. Le tout doit rester sous 26 mm depuis le mur.

</details>

<details>
<summary class="buy"><b>Servo (1)</b><span><a href="https://www.amazon.fr/dp/B0C1NCVS6J">Miuzei MF90, lot de 2</a></span><span>9,99 €<small>utilisé : 5,00 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** format MG90S, engrenages en métal, 180°, 4,5/5 sur 651 avis.

**À la réception :**
- **Avant de découper le pignon**, mesure l'axe cannelé. La fiche dit 4,6 mm, le trou du moyeu en bois fait 4,8 mm : s'il patine, le trou est à réduire dans `courroies/scripts/wood.mjs`.
- Du dessus des pattes au bout de l'axe : environ 11 mm.
- Essaie-le branché, puis dans son support, **avant de coller ses pattes**.
- Fil rouge sur `5V` de la prise **Probe**, **jamais sur `V` de la prise TTL** : elle sort du 12/24 V et grille le servo.

</details>

<details>
<summary class="buy"><b>Écran OLED 0,91" (1)</b><span><a href="https://www.amazon.fr/dp/B0D2L1ZDWP">APKLVSR, écran I2C 128 × 32, lot de 3</a></span><span>14,99 €<small>utilisé : 5,00 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** circuit de 38 × 12 mm coté sur la fiche, juste pour le logement. 4,3/5. Broches déjà soudées sur les photos : il les faut, les fils Dupont s'y branchent sans soudure.

**À la réception :**
- Essaie-le avant de le fixer : le texte doit être net. La puce n'est pas indiquée, il faut une SSD1306.
- La nappe, au bout, est fragile : pose l'écran dans son cadre avant de coller celui-ci.
- Écran : GND, VCC, SCL, SDA. Carte : 3V3, G, SDA, SCL. **Suis les noms, pas l'ordre.**

</details>

<details>
<summary class="buy"><b>Carte micro SD (1)</b><span><a href="https://www.amazon.fr/dp/B0GV3MB5MP">SanDisk Extreme 32 Go</a></span><span>27,99 €<small>utilisé : 27,99 €</small></span><span>30 déc.</span></summary>

Une carte de **32 Go au plus** que tu as déjà suffit. Au premier démarrage, le robot peut la formater : tout est effacé.

</details>

<details>
<summary class="buy"><b>Câble d'alimentation (1)</b><span><a href="https://www.amazon.fr/dp/B0GFFZBWN5">QUARKZMAN USB-C → rond, 20 V 3 A, 2 m</a> <mark>À mesurer</mark></span><span>9,39 €<small>utilisé : 9,39 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** 20 V fixes, prise coudée de 5,5 × 2,1 mm, câble de 3,6 mm qui se coince dans le crochet du capot. Aucun avis, un seul en stock.

**À la réception :**
- **Avant de le brancher sur la carte**, mesure sa sortie, câble branché sur la rallonge et le chargeur : environ 20 V, avec le **plus au centre**. La fiche n'indique pas la polarité, et à l'envers la carte peut griller.
- Couche le coude vers le centre du robot, parallèle au mur : le câble monte tout droit dans le crochet du capot, en un seul virage, sans boucle. Mesure le diamètre du câble à la réception : le crochet est découpé pour 3,6 mm. Il passe alors devant la prise USB : programme la carte avant.

</details>

<details>
<summary class="buy"><b>Rallonge USB-C (1)</b><span><a href="https://www.amazon.fr/dp/B0CL1YVQ61">CLEEFUN mâle → femelle, 100 W, 3 m</a> <mark>À mesurer</mark></span><span>12,99 €<small>utilisé : 12,99 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** sur un mur de 300 × 280 cm, chargeur au sol, il faut jusqu'à 3,75 m. Avec le câble de 2 m, elle en donne 5. Prévue pour 20 V et 5 A, le câble en demande 3. 77 g, 4,3/5.

**Branchement :** chargeur, rallonge, câble d'alimentation, robot. Garde le raccord près du sol, pour que le robot ne porte pas la rallonge.

**À la réception :** mesure les 20 V avec elle. Si tu ne les trouves pas, refais la mesure sans elle : certaines rallonges USB-C passent mal la demande de 20 V.

</details>

<details>
<summary class="buy"><b>Chargeur USB-C (1)</b><span><a href="https://www.amazon.fr/dp/B094QKV6S8">Anker Nano II 65 W</a></span><span>23,99 €<small>utilisé : 23,99 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** un seul port USB-C, 20 V et 3,25 A écrits sur la fiche : ce que demande le câble d'alimentation. Vendu sans câble, il n'en faut pas d'autre.

</details>

<details>
<summary class="buy"><b>Fils Dupont 20 cm (7)</b><span><a href="https://www.amazon.fr/dp/B01JD5WCG2">ELEGOO, lot de 120</a></span><span>8,99 €<small>utilisé : 0,52 €</small></span><span>30 déc.</span></summary>

Il en faut 4 femelle-femelle et 3 mâle-femelle : le lot en a 40 de chaque sorte. Aluminium cuivré, plus cassant que le cuivre : plie doucement.

</details>

<details>
<summary class="buy"><b>Poulies GT2 16 dents (2)</b><span><a href="https://www.amazon.fr/dp/B07SYGFJK9">KeeYees, lot de 6</a></span><span>11,48 €<small>utilisé : 3,83 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** 16 dents, trou de 5 mm, pour courroie de 6 mm, 2 vis chacune et la clé.

**À la réception :** compte 16 dents, et mesure environ 13 mm de diamètre et 14 mm de long (non indiqués). Essaie-les sur l'axe du moteur.

</details>

<details>
<summary class="buy"><b>Courroie GT2 (2 × 5 m)</b><span><a href="https://www.amazon.fr/dp/B097RV98BN">Turmberg3D, 5 m : <b>en prendre 2</b>, à 14,99 € pièce</a></span><span>29,98 €<small>utilisé : 29,98 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** 6 mm de large, pas de 2 mm, renfort en fibre de verre : elle ne s'allonge pas. Une courroie de 5 m par côté. 14,99 € l'une.

**Avant de commander :** la page **Mon mur** donne la longueur qu'il te faut. Au-delà de 5 m par côté, c'est trop court.

**À la réception :** 10 dents sur 20 mm. Elle doit entrer dans les dents de la poulie sans jouer.

</details>

<details>
<summary class="buy"><b>Roulements 623ZZ (2)</b><span><a href="https://www.amazon.fr/dp/B0F1F319XB">XSHAO, lot de 30</a></span><span>13,99 €<small>utilisé : 0,93 €</small></span><span>30 déc.</span></summary>

3 × 10 × 4 mm, sans collerette.

</details>

<details>
<summary class="buy"><b>Vis et écrou M3</b><span><a href="https://www.amazon.fr/dp/B0CJ6L82T8">KOXXIAMOQ, coffret de 600</a></span><span>8,58 €<small>utilisé : 0,70 €</small></span><span>30 déc.</span></summary>

**Pourquoi :** 20 vis de chaque longueur, tête cylindrique à six pans creux, écrous de 5,5 mm, clé fournie. Le servo se colle, il n'en demande pas.

Ce qui sert, longueur comptée sous la tête :

| Vis | Quantité | Où |
|---|---|---|
| M3 × 6 | 4 | Carte |
| M3 × 8 | 7 | Plaque des moteurs (6), milieu du capot (1) |
| M3 × 10 | 2 | Roulements |
| M3 × 12 | 4 | Butées (2), écran (2) |
| M3 × 14 | 4 | Coins du capot. Plus longue, elle toucherait le mur |
| M3 × 25 | 6 | Moteurs |
| Écrou M3 | 22 | Un par vis, sauf les moteurs, et un pour le feutre |

**À la réception :** la tête doit entrer dans les logements de 6 mm.

</details>

<details>
<summary class="buy"><b>Vis à main M3 (1)</b><span><a href="https://www.amazon.fr/dp/B0DS6BJKD1">QUARKZMAN M3 × 12, lot de 10</a></span><span>7,99 €<small>utilisé : 0,80 €</small></span><span>30 déc.</span></summary>

Pour serrer le feutre sans outil : tête moletée de 13 mm. Une vis de 6 mm serait trop courte pour toucher le feutre.

**À la réception :** visse-la dans un écrou M3 du coffret. Un acheteur a reçu un filetage trop fin. Une M3 × 12 du coffret, avec sa clé, dépanne.

</details>

<details>
<summary class="buy"><b>Feutres (3 boîtes)</b><span><a href="https://www.amazon.fr/dp/B00TWG8QO0">Crayola Ultra-Clean, 12 pointes larges</a> : <b>en prendre 3</b>, à 9,06 € la boîte <mark>Test sur le mur</mark></span><span>27,18 €<small>utilisé : 2,27 €</small></span><span>30 déc.</span></summary>

**Pourquoi 3 boîtes :** chacune contient **un seul noir**, et le noir s'use vite. 9,06 € l'une. Gamme de l'auteur du robot, 4,6/5.

**Pour la suite :** <a href="https://www.amazon.fr/dp/B00934NGDC">boîte de 12 noirs Ultra-Clean</a>, 29,08 €, livrée vers le 8 janvier, pas comptée dans le total. Ne la confonds pas avec la boîte « Original », dont le titre ne dit pas « Washable ».

**Avant de dessiner :** essaie dans un coin caché du mur, surtout le noir. La boîte annonce un lavage sur la peau, les vêtements et les surfaces non poreuses.

**À la réception :** corps de **16,5 mm au plus** (non indiqué), à mesurer avant de coller le tube du stylo.

</details>

Prix et dates relevés le 27 décembre 2026, sans compte Amazon : ils peuvent changer avec ton adresse ou Prime. Entre parenthèses, la quantité utile au robot.
