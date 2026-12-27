# Montage

L'ordre et les vis viennent des plans d'origine et des cotes de la version bois ; personne ne l'a encore montée en vrai. L'ordre ci-dessous a été vérifié par le calcul : chaque bloc descend à sa place sans buter. Fais chaque étape **à blanc, sans colle**, avant de coller.

Le nom de chaque pièce (F-01, M-07…) est gravé à la découpe quand elle est assez grande. L'auteur montre le montage de la version imprimée en deux vidéos : [partie 1](https://youtu.be/Hjp9P1Shx5E) et [partie 2](https://youtu.be/2E3Al3Hgfg8).

## Coller la semelle et les supports
<!-- bois: fond:0-2, fond-goujons, servo; vue: iso -->
1. Pose la grande plaque à plat. C'est le côté mur : sa face du dessous doit rester propre et lisse.
2. Colle les deux couches suivantes par-dessus. **2 goujons de 9 mm** calent le siège du servo.
3. Assemble les deux plaques du servo avec **2 goujons de 6 mm**, puis enfonce leur languette dans la fenêtre de la semelle et colle.

**Écrous :** retourne la semelle et enfonce **8 écrous M3** dans les logements à six pans : 4 pour la carte, 4 pour les coins du capot. Une goutte de colle cyanoacrylate sur le bord les retient, jamais dans le filetage. Rien ne doit dépasser côté mur.

**Pour aligner :** passe des vis M3 dans les trous des coins, elles servent de guides. Retire-les avant que la colle prenne. Vérifie à l'équerre les pièces debout.

**Goujons :** ce sont les petites lamelles de 3,4 mm de large. Elles rentrent serrées dans les trous carrés et mettent les couches en face. Essaie d'abord dans une chute (**Tester les goujons** dans l'app CNC) : le bois est mince autour des trous. Si ça force, ponce la lamelle, ne tape pas. Ponce ce qui dépasse, surtout côté mur.

## Monter les parois du fond
<!-- bois: fond:3-10; vue: iso -->
Empile les couches restantes autour du support du servo : les huit grandes parois avec leurs petites pièces. Colle fine, pièces serrées ou sous un poids, bords bien alignés.

**Passage du tournevis :** à l'arrière, la 2e et la 3e de ces parois sont en deux morceaux. Laisse les **6 mm** vides entre les deux : on y passera un tournevis pour la vis du pignon.

**N'oublie pas les 7 écrous M3 de la 7e paroi** (6 pour la plaque des moteurs, 1 au milieu pour le capot) : une fois la 8e collée, on ne peut plus les mettre. Pas de colle dessus. Avant que la colle du bois prenne, visse une vis M3 dans chacun pour vérifier qu'il est en face, puis retire-la.

**Aucune vis ne tient dans le bois nu :** chacune prend dans un écrou, sauf celles des moteurs, qui prennent dans le métal du moteur.

## Coller la plaque des moteurs
<!-- bois: plaque, moteur-gauche:1-6, moteur-gauche-guide, moteur-droit:1-6, moteur-droit-guide; vue: iso -->
Une seule grande plaque porte les deux moteurs. **Elle se visse sur le fond, elle ne se colle pas** : elle doit pouvoir s'enlever.

1. Repère le dessus : les deux logements à six pans restent visibles, chacun sous un roulement. Colle les deux rondelles des roulements et les colonnes, couche par couche. Des vis M3 × 25 passées dans les trous gardent tout aligné.
2. Glisse un **écrou M3** par-dessous dans chaque logement à six pans.
3. De chaque côté, colle les deux guides de courroie debout dans leurs fentes, puis leur chapeau : leurs languettes entrent dans ses encoches.

La courroie passe entre les deux guides : aucune colle ne doit y rester.

## Coller le tube du stylo et sa crémaillère
<!-- bois: stylo:0-16, stylo-goujons, cremaillere; vue: iso -->
1. Enfile les 17 anneaux sur ton feutre emballé dans du papier cuisson : il sert de guide.
2. Les trois anneaux à pattes vont en bas, un sur deux. La crémaillère s'y accroche.
3. Les onze anneaux du haut ont deux oreilles : enfonce les goujons dedans, **15 puis 18 mm** d'un côté, **18 puis 15 mm** de l'autre.
4. Glisse un **écrou M3** dans le bossage, en haut, avant de coller l'anneau du dessus. C'est la vis à main qui serre le feutre.

Le tube doit coulisser dans le trou du fond sans forcer. Ponce si besoin.

## Coller le capot
<!-- bois: capot:0-10, ecran-ecrous, ecran-cadre; vue: iso -->
1. Colle les dix couches de parois, puis la face. Les six premières laissent un passage pour les prises **POWER** et **USB**, et les trois premières une encoche pour la carte SD : entre les deux, un petit morceau se colle à part. Aligne-le au ras de la paroi.
2. Colle le cadre de l'écran **sur** la face, autour de l'ouverture.
3. Sous la face, colle les deux petites plaques à six pans, avec un **écrou M3** dans chacune. Aligne le tout avec les 2 vis M3 × 12 de l'écran.
4. Le petit crochet du bord, côté prises, tiendra le câble d'alimentation : essuie la colle qui coule dans sa fente.

Pose-le sur le fond sans colle pour vérifier qu'il s'emboîte.

## Installer les moteurs
<!-- modules: motors, pulleys, bearings; vis: moteurs, roulements; bois: cale; vue: iso; cache: capot, ecran-ecrous, ecran-cadre -->
Tout se fait sur la plaque seule, posée sur la table. **L'ordre compte.**

1. **Les roulements d'abord :** visse chaque roulement 623ZZ avec une vis M3 × 10, sans bloquer, il doit tourner librement. Une fois le moteur posé, cette vis est cachée dessous.
2. **Les poulies ensuite, sur les moteurs encore libres :** mets la cale contre le moteur, autour de l'axe. Enfile la poulie jusqu'à la cale, **dents du côté opposé au moteur**, puis serre ses petites vis. Retire la cale.
3. **Les moteurs enfin :** descends chaque moteur avec sa poulie, décalé d'un petit millimètre vers le haut du robot, car la poulie frôle le roulement. Une fois en bas, ramène-le en face de ses trous.
4. Visse chaque moteur par le dessous avec **3 vis M3 × 25**.
5. Regarde de côté : les dents doivent être en face du roulement. Sinon, bouge un peu la poulie sur son axe.

Ne fixe pas encore la plaque sur le fond : le servo, la carte et le tube passent d'abord.

## Installer le servo
<!-- modules: servo; vue: iso; cache: capot, ecran-ecrous, ecran-cadre, cale, plaque, moteur-gauche, moteur-droit, moteur-gauche-guide, moteur-droit-guide, motors, pulleys, bearings -->
**Avant la carte :** après, le servo ne passe plus.

1. Essaie-le d'abord sur la table, branché à la carte. Fais avant les vérifications de la page **Câblage**. **Jamais le fil rouge sur `V` de la prise TTL : elle sort du 12/24 V.**
2. Descends-le dans le fond environ 1 cm en avant de son support, côté prises, puis recule-le dans sa fenêtre, l'axe vers l'arrière du robot.
3. Colle ses deux pattes sur le support avec un peu de colle cyanoacrylate. Pas une goutte près de l'axe.

## Installer la carte et les pilotes
<!-- modules: board, drivers; vis: carte; vue: iso; cache: capot, ecran-ecrous, ecran-cadre, cale, plaque, moteur-gauche, moteur-droit, moteur-gauche-guide, moteur-droit-guide, motors, pulleys, bearings -->
Rien n'est branché au secteur.

1. Descends la carte **tout droit** sur ses quatre appuis, prises vers le bas du robot.
2. Fixe-la avec **4 vis M3 × 6**.
3. Mets les petits interrupteurs sous les pilotes **tous sur OFF**.
4. Enfiche les deux pilotes TMC2209 en **X** et en **Z**. L'emplacement Y reste vide. Compare les noms des broches du pilote et de la carte : à l'envers, il grille.
5. Colle les dissipateurs.
6. Branche les 3 fils du servo, un par un, avec les fils Dupont : **orange** sur `S` de la prise **TTL**, **rouge** sur `5V` et **brun** sur `G` de la prise **Probe**. **Jamais le rouge sur `V` de TTL : elle sort du 12/24 V.**

Lis la page **Câblage** avant de continuer.

## Poser le tube et le pignon
<!-- bois: pignon; vue: iso; cache: capot, ecran-ecrous, ecran-cadre, cale, plaque, moteur-gauche, moteur-droit, moteur-gauche-guide, moteur-droit-guide, motors, pulleys, bearings -->
1. Colle les deux roues dentées et le moyeu avec **2 goujons de 9 mm** : ils mettent les dents en face. Ponce-les au ras.
2. Glisse le tube du stylo par le haut, crémaillère côté servo. **Fais-le maintenant** : une fois la plaque des moteurs vissée, la crémaillère ne passe plus.
3. Le programme et la carte SD en place (page **Logiciel**), allume une première fois et mets le servo en position de repos (**Park Servo** dans l'interface). Coupe le courant.
4. Soulève le tube de **6 mm** (feutre levé). Descends le pignon derrière la crémaillère, moyeu vers le servo, puis pousse-le sur l'axe : ses dents entrent dans celles de la crémaillère. Si elles tombent face à face, bouge le tube d'un millimètre.
5. Mets la vis du pignon avec un tournevis fin (**5 mm de diamètre au plus**), par le passage dans la paroi arrière. Une goutte de graisse ou un bout de ruban adhésif tient la vis au bout du tournevis.

## Fixer les moteurs et brancher
<!-- vis: porte-moteurs, butees; vue: top; cache: capot, ecran-ecrous, ecran-cadre, cale -->
1. Pose **2 écrous M3** dans les logements des ailes, sur le dessus du fond : ils serviront aux butées.
2. Descends la plaque avec ses moteurs par-dessus le tube : l'encoche du milieu laisse passer son bossage. La vis à main du feutre ne doit pas être montée.
3. Visse-la sur le fond avec **6 vis M3 × 8**.
4. Visse les **2 vis de butée** M3 × 12 sur les ailes, jusqu'à ce que la pointe touche le fond : elles se bloquent et dépassent d'environ 6 mm. Les boucles des courroies s'y accrochent au démarrage.
5. Vérifie que le tube monte et descend librement.
6. Courant coupé, branche les câbles **côté carte** : moteur gauche sur **X-Motor**, droit sur **Z-Motor**.
7. Fais sortir chaque câble vers le haut, juste devant son moteur, et garde les fils loin des poulies et du tube. **Le côté moteur se branche après le capot** : sa fiche gênerait la descente du capot.

## Enfiler les courroies
<!-- modules: belts; bois: boucle-gauche, boucle-droite; vue: top; cache: capot, ecran-ecrous, ecran-cadre, cale -->
1. Coupe deux courroies : la page **Mon mur** donne la longueur.
2. Colle les trois couches de chaque boucle. Glisse un bout de courroie dedans.
3. L'autre bout : par-dessus la poulie côté dents, autour, entre la poulie et le roulement, puis dehors par le guide.
4. Tire à la main : la courroie doit suivre sans sauter ni frotter.

## Monter l'écran sur le capot
<!-- modules: screen; vis: ecran; bois: ecran-bride; vue: iso; cache: fond, fond-goujons, servo, plaque, moteur-gauche, moteur-gauche-guide, moteur-droit, moteur-droit-guide, stylo, stylo-goujons, cremaillere, pignon, cale, boucle-gauche, boucle-droite, motors, pulleys, bearings, board, drivers, belts -->
Sans soudure : l'écran a déjà ses broches, elles descendent dans l'ouverture du capot.

1. Pose l'écran dans son cadre, affichage vers toi, broches vers le bas.
2. Mets un petit bout de ruban mousse fin entre le verre et la bride si l'écran bouge. Ne force pas sur le verre.
3. Pose la bride par-dessus et serre-la doucement avec **2 vis M3 × 12**.
4. Retourne le capot et enfonce **4 fils Dupont** femelle-femelle, un par broche. Note la couleur de chaque nom : GND, VCC, SCL, SDA.
5. Couche les fils juste sous les fiches : il reste environ 4 mm au-dessus de la carte.

Le radiateur des pilotes doit rester **sous 26 mm depuis le mur**.

## Fermer
<!-- modules: marker; vis: capot-coins, capot-milieu; vue: iso; cache: cale -->
1. Branche les **4 fils** de l'écran sur la prise **I2C** de la carte, en suivant les noms des broches (voir **Câblage**).
2. Descends le capot tout droit. Le câble de chaque moteur se loge dans la petite encoche du bord, sous le moteur. Ne pince aucun fil. Visse : **4 vis M3 × 14** aux coins et **1 vis M3 × 8** au milieu.
3. Toujours courant coupé, branche les câbles **côté moteur**. Ne les coupe pas, il faudrait souder : avant de fermer, enroule ce qui dépasse à plat au-dessus de la carte, côté prises, et attache-le. Rien ne doit toucher les poulies, le tube ni l'antenne.
4. Glisse le câble d'alimentation dans le crochet du capot, **par le côté**, et pousse-le jusqu'au fond : il se coince, sans vis. Tire un peu dessus : il ne doit pas bouger. S'il glisse, ajoute un tour de ruban adhésif sur le câble.
5. Glisse le feutre dans le tube et serre la vis à main.
