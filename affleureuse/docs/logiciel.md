# Logiciel

La carte reçoit [FluidNC](http://wiki.fluidnc.com/), comme la V2. La butée est l'axe `X`, la hauteur l'axe `Z`. Tu règles depuis un téléphone ou un ordinateur, par Wi-Fi.

Réglages **jamais essayés** : le fichier suit l'exemple officiel de la carte, mais n'a tourné sur aucune machine.

> **Ne règle que fraise arrêtée.** Les moteurs peuvent bouger pendant que l'affleureuse tourne : rien ne l'empêche. C'est à toi de l'arrêter d'abord. Pour toucher le téléphone aussi : son support est derrière la fraise, ta main passe au-dessus. Attends qu'elle soit **complètement arrêtée**.

## Installer

1. Installe FluidNC depuis un navigateur, avec [son installateur](https://installer.fluidnc.com/).
2. Envoie le fichier ci-dessous sous le nom `config.yaml`.
3. Redémarre, et lis les messages : aucune erreur.

## Mettre en route, arrêter

- **Avant d'armer**, vérifie que le bouton de l'affleureuse est sur `0`. Puis le bouton **vert** devant : la carte s'allume. Le bouton rouge de l'affleureuse, sous la table, reste celui qui lance la fraise.
- **Arrêter vite :** une tape sur le clapet rouge. Il coupe tout, mais **la fraise tourne encore quelques secondes** : garde les mains loin.
- **Après un arrêt d'urgence**, l'affleureuse ne repart pas toute seule, même si son bouton est resté sur `I` : c'est sa protection, d'après la notice. Remets-la sur `0`. La carte a perdu sa position : refais `$H`.

## À chaque mise en route

1. Lance la prise d'origine (`$H`) : la fraise rentre sous la table, puis la butée va au fond et se remet d'équerre.
2. **Zéro de la hauteur**, à refaire à chaque changement de fraise. Dans l'application : bouton **Fraise**, **Trouver les zéros**, **La hauteur**. L'écran dit quoi faire, **une étape à la fois**, avec un dessin qui suit la machine. Dans la vue 3D, le bouton **Zéro en place** montre le protecteur baissé et les deux pinces.
   **Sans l'application** : affleureuse débranchée, juste après `$H`, butée à 33 mm, protecteur baissé jusqu'à la table, molettes **desserrées**, les deux pinces en place, contact essayé. Puis `G21 G91 G38.2 Z51 F100 P0`, puis `G90`. Si le protecteur se soulève, le contact ne marche pas : arrête tout de suite.
3. Retire les deux pinces : la bleue sur sa languette, sous la table ; la noire, lâche-la, son fil redescend dans le trou. **Remonte le protecteur** et serre ses molettes. **Regarde que rien ne touche la fraise** avant de rebrancher.

## Zéro de la butée

À faire une fois, puis si tu démontes la butée ou si une coupe tombe à côté. Le plus simple : dans l'application, le bouton **Ici = 0**, entre Avancer et Reculer. Amène la butée où tu veux ton zéro, touche-le, puis touche encore pour confirmer. Rien ne bouge, la carte s'en souvient même éteinte.

**Le bon endroit :** le devant de la butée, pile au milieu de la fraise. Les distances affichées et la sécurité qui empêche de toucher partent de là. Pour l'aligner : une tige bien droite dans la pince, affleureuse **débranchée**, et une règle contre la butée.

### Plus précis : le guide

Bouton **Fraise**, **Trouver les zéros**, puis **La butée**. Il trouve les deux zéros à la suite, étape par étape.

1. Une **tige lisse de 6 mm** remplace la fraise, le temps du réglage. Un foret à métal va aussi, **à l'envers** : la partie torsadée dans la pince, la queue lisse en haut. **Ne lance jamais l'affleureuse avec.**
2. Protecteur baissé, **molettes desserrées** : la tige monte doucement et touche la plaque. C'est la hauteur.
3. Protecteur **serré** : la butée avance doucement et le bord de la plaque touche la tige. Elle est alors à **66 mm** de l'axe : 63 mm de plaque et 3 mm de demi-tige.
4. Tout s'écarte. Retire la tige, monte ta fraise, et refais **La hauteur** avec elle.

- **Pourquoi pas la fraise ?** Selon l'angle où elle s'arrête, ses dents touchent plus ou moins tôt. Et pour toucher sa queue, il faudrait la monter si haut que la pince bleue cognerait l'anneau.
- Sans contact, la machine s'arrête d'elle-même et ne change rien : 21 mm au-dessus du zéro d'origine pour la fraise, 3 mm après le contact attendu pour la butée.
- **Mesure les 63 mm** une fois pour toutes, du devant de la butée au bord avant de la plaque. Autre cote : change `GAUGE` (`affleureuse/src/calc/layout.ts`), puis refais la page (`npm run app`).
- **Arrêter** pendant une recherche met la carte en pause : éteins-la, rallume-la, refais `$H`.
- Jamais essayé sur la vraie machine. Première fois : main sur l'arrêt d'urgence, il coupe aussi les moteurs.

### Vérifier, ou faire sans l'application

1. Fais une feuillure de 8 mm dans une chute, fraise de 12, passe de 3 mm : `G21 G90 G0 X2 Z3`.
2. Mesure sa vraie largeur. Trouvé 8,3 au lieu de 8 : la butée est 0,3 mm trop loin.
3. Envoie `G10 L20 P1 X…` avec la position affichée **plus** l'écart, ici 2 + 0,3 = `X2.3`. Refais une coupe pour vérifier.

## Régler

Une seule commande place tout : `G21 G90 G0 X… Z…`, en mm.

| Travail | `X`, la butée | `Z`, la hauteur |
|---|---|---|
| Feuillure, une marche au bord | largeur voulue **moins** le rayon de la fraise | profondeur de la passe |
| Rainure, un creux loin du bord | distance du bord à la rainure **plus** le rayon | profondeur de la passe |
| Fraise à roulement | `140`, butée rangée | profondeur de la passe |

Exemple : feuillure de 8 mm, fraise de 12, donc rayon 6. `X` = 8 − 6 = 2, et la première passe s'écrit `G21 G90 G0 X2 Z3`.

1. Affleureuse arrêtée, envoie la commande depuis la page de FluidNC.
2. Serre les deux molettes de la butée, puis mets l'affleureuse en route.
3. Pour la passe suivante, **fraise arrêtée**, change seulement `Z`, de 3 mm au plus.

**Limite :** pour une feuillure, `Z` ne dépasse pas **24** et la fraise **25 mm** de diamètre, le maximum écrit sur l'affleureuse ; au-dessus de 20, passes très fines. La butée avance jusqu'à **−20** : la fraise rentre alors dedans. L'ouverture de la butée est petite, pour bien tenir la planche.

La page **Simulation** a un bouton pour chaque mouvement, et refuse ceux qui feraient toucher la butée.

**Desserre les molettes** avant de bouger la butée : sinon les moteurs forcent et perdent leur place. Refais alors `$H`.

FluidNC a des boutons à toi (macros) : gardes-y tes réglages les plus courants.

## Changer de fraise

1. Affleureuse **débranchée**, retire l'anneau : il tient en force, sans vis. Desserre les deux molettes qui bloquent la butée. Dans l'application, touche **Changer la fraise**, puis **Confirmer** : la butée recule, puis tout monte. Sans l'application, dans la page de FluidNC : `G53 G0 X90` **d'abord**, `G53 G0 Z65` **ensuite**. **Jamais au-dessus de `Z45` avec l'anneau en place** : le moyeu de l'affleureuse le pousserait dehors. Toute la partie noire sort au-dessus de la table, l'écrou et le filetage dessous : les deux clés passent. Avec la butée avancée, la fraise toucherait le protecteur.
2. Tape sur l'arrêt d'urgence, puis **débranche la table du mur**. Sans courant, la vis retient la hauteur, avec peu de marge : ne tire pas sur l'affleureuse.
3. Change la fraise : clé de **13** sur l'axe, clé de **19** sur l'écrou, d'après la notice ; range-les ensuite sur leurs tourillons, à gauche. Enfonce **toute la queue** dans la pince, comme le demande la notice, et serre. La table accepte une fraise qui dépasse de 20 à 60 mm : pas besoin d'en laisser sortir pour gagner de la hauteur. Sans fraise, ne serre l'écrou qu'à la main.
4. Rebranche, refais `$H` **butée toujours reculée**, **puis** remets l'anneau, bien enfoncé, vérifie que la fraise est bien rentrée sous la table, et refais le zéro de la hauteur.

## Tes 12 fraises

Coffret Tivoly de 12, queue de 6 mm, diamètres lus au dos.

| Fraises | Sur cette table |
|---|---|
| Droites de 8, 10 et 16 mm ; à affleurer, queue d'aronde et en V de 12,7 mm ; à gorge de 15,8 mm | Passent dans l'anneau et dans l'ouverture de la butée |
| Chanfrein de 30 ; quart de rond de 31,8 ; à rainer de 32 ; doucines de 34,9 et 35 mm | **Interdites avec cette affleureuse** : sa plaque dit 25 mm au plus (« Dmax ») |

**5 de tes 12 fraises sont donc trop grosses** pour elle, sur cette table comme à la main. Pour les autres, lis la vitesse maximale écrite sur sa queue ou sa notice : l'affleureuse tourne **toujours à 32 000 tours par minute**. En dessous, ne l'utilise pas.

## L'application du téléphone

Une page web que **la carte donne elle-même** : tu ouvres son adresse dans le navigateur du téléphone, rien à installer. Un seul écran : la **hauteur de sortie de la fraise**, la **distance de la butée** à l'axe de la fraise (le `X` de la carte) et, en dessous, au bord de la fraise. Quatre boutons : **Descendre**, **Monter**, **Avancer**, **Reculer**, par pas de 0,1 ou 1 mm, et 10 mm pour la butée seulement ; et **Ici = 0**, qui dit à la carte que la butée est à 0 là où elle se trouve. Le téléphone de la **Simulation** affiche la même, et ses boutons marchent : vue **Téléphone**.

- <a href="PAGE" download="index.html.gz">Télécharger la page pour la carte (index.html.gz)</a>
- [L'essayer ici, sans machine](app/index.html)

**Jamais essayée avec la vraie carte.** Essayée seulement avec une fausse carte, qui répond comme FluidNC. L'envoi du fichier sur la carte suit le code de FluidNC 4.1.1, sans essai non plus. Premier essai : **affleureuse débranchée**, main sur l'arrêt d'urgence.

> **Elle ne sait pas si la fraise tourne.** **Elle ne la lance pas et ne l'arrête pas non plus** : ça se fait à l'interrupteur de l'affleureuse. Le grand bouton du bas sert à le lui dire : **J'ai arrêté la fraise** débloque les réglages, **Je lance la fraise** les bloque tous. **Regarde** que la fraise est arrêtée avant de débloquer. Ils se rebloquent aussi après une minute sans appui. **Rien sur l'écran n'est un arrêt d'urgence.** Pendant un réglage, **Je lance la fraise** arrête aussi le moteur du réglage, par le Wi-Fi, jamais la fraise. Pour un danger : l'arrêt d'urgence, devant à droite.

**Les mesures viennent des moteurs, pas d'un palpeur.** Si un moteur force et perd des pas, l'écran ne le voit pas. Vérifie la première coupe au pied à coulisse.

### Mettre la page sur la carte

Une seule fois, puis à chaque nouvelle version (étape 3 seulement). FluidNC n'affiche que sa page d'accueil : la nôtre prend cette place, et celle de FluidNC reste à côté, sous un autre nom.

1. Télécharge `index.html.gz` ci-dessus, **sans l'ouvrir ni le décompresser**.
2. Ouvre la page de la carte. Dans son terminal, envoie : `$LocalFS/Rename=index.html.gz>fluidnc.html.gz`. Une seule fois : sinon tu écrases la page de FluidNC avec la nôtre.
3. Recharge la page : la carte montre une page simple, avec la liste de ses fichiers. Envoie-lui `index.html.gz`. Plus tard, cette liste s'ouvre par l'adresse de la carte suivie de `/?forcefallback=yes`.
4. Recharge encore : l'application s'affiche.

Quelque chose cloche ? Rien n'est perdu : la liste des fichiers s'ouvre toujours, et le câble USB permet de tout remettre.

### L'ouvrir

1. Mets le téléphone sur le même Wi-Fi que la carte.
   - **Au garage, sans le Wi-Fi de la maison :** la carte fait le sien, nommé `FluidNC`, mot de passe d'origine `12345678`. Change-le dans la page de FluidNC : avec lui, n'importe qui à portée peut bouger la machine. Puis ouvre `http://192.168.0.1`. Android prévient qu'il n'y a pas internet : reste connecté. Si la page ne vient pas, coupe les données mobiles.
   - **Sur le Wi-Fi de la maison :** ouvre `http://fluidnc.local`, ou les quatre nombres que ta box donne à la carte.
2. Garde l'adresse sur l'écran d'accueil : menu du navigateur, « Ajouter à l'écran d'accueil ».
3. Touche le bouton **Fraise**, en haut à droite, et choisis celle qui est montée : l'application s'en sert pour ne pas la laisser toucher la butée. À chaque changement, choisis la nouvelle : l'écran rappelle de refaire le zéro, jusqu'à ce qu'il soit refait.

Le même bouton mène à **Trouver les zéros** et à la **Page de FluidNC**, pour `$H` et les commandes. Une page web ne peut pas garder l'écran allumé : allonge la mise en veille dans les réglages du téléphone.

### Changer la fraise, et ranger

Deux boutons en haut de l'écran, avec **deux appuis** chacun : le premier pose une question en bas de l'écran, le second, **Confirmer**, lance le mouvement. Il faut avoir touché **J'ai arrêté la fraise** avant.

- **Changer la fraise** : la butée recule si elle est trop près, puis l'affleureuse monte tout en haut. **Retire l'anneau avant**, sinon elle le pousse dehors, et **desserre la butée**, sinon la fraise peut toucher le protecteur. L'application ne voit ni l'un ni l'autre. Compte une demi-minute.
- **Ranger** : l'affleureuse descend tout en bas, la fraise sous la table. Retire tes mains et les clés avant.

Pendant le trajet, le grand bouton du bas l'arrête. Ces deux boutons vont plus loin que ta sortie max et ta rentrée min : c'est voulu.

### Bloquer la butée

**Rien à toucher sur l'écran** : tu tournes les deux molettes, un petit contact sous chacune le dit à la carte, et l'écran affiche **Bloquée par ses molettes**. L'application refuse alors de bouger la butée : les moteurs ne peuvent pas forcer. Desserre-les de deux tours, et les boutons reviennent. Si tu serres pendant qu'elle avance, elle s'arrête.

- **Une seule molette serrée suffit** à afficher « Bloquée ». Avant de couper, serre bien **les deux** : l'écran ne sait pas s'il en manque une.
- Elle te prévient si tu lances la fraise sans avoir bloqué.
- Un fil coupé ou un contact mal réglé, et elle croit la butée libre : **essaie chaque molette seule**, au montage et de temps en temps.
- `$H` et les commandes de la page de FluidNC passent outre : **desserre toujours avant**, et avant d'allumer la carte aussi. Une molette serrée au démarrage peut la mettre en alarme : desserre, puis refais `$H`.

Dans les réglages de la carte, c'est `macro0_pin`, avec une macro **vide** : elle ne lance rien. D'après le code de FluidNC ; **pas encore essayé en vrai**.

### Sortie max et rentrée min

La machine monte et descend plus que nécessaire, pour accepter toutes les longueurs de fraise. À toi de fixer jusqu'où, dans le bouton **Fraise** :

- **Sortie max** : la pointe ne montera pas plus haut au-dessus de la table. Par exemple `20`.
- **Rentrée min** : la pointe ne descendra pas plus bas. Par exemple `-5`, soit 5 mm sous la table.

Vide : toute la course. L'écran rappelle les deux chiffres sous la mesure, et le téléphone les garde. Ils comptent depuis le **zéro de la hauteur** : après un changement de fraise, ils ne jouent plus tant que tu n'as pas refait ce zéro et coché sa case. Ils n'arrêtent que les boutons de l'application, pas les commandes tapées dans la page de FluidNC, comme `$H` ou `G53`.

L'application s'arrête aussi toute seule avant que l'affleureuse pousse l'anneau. Seul **Changer la fraise** va plus haut.

### S'en servir

1. Fais la prise d'origine (`$H`, dans la page de FluidNC), puis **Trouver les zéros**.
2. Fraise arrêtée, molettes desserrées : touche **J'ai arrêté la fraise**.
3. Choisis le pas, puis règle. Un appui, un pas.
4. **Resserre les deux molettes** : l'écran dit « Bloquée ». Touche **Je lance la fraise**, puis mets-la en route à son interrupteur.

L'application refuse de sortir des courses, et de faire toucher la fraise ou la pince à la butée, d'après la hauteur, la distance et la fraise choisie. Une fraise mal choisie dans la liste fausse ce contrôle.

| L'écran dit | Pourquoi |
|---|---|
| Cherche la carte… | Machine éteinte, ou téléphone passé sur un autre Wi-Fi |
| Carte perdue | Plus de réponse depuis 1,5 s : les mesures s'effacent. Un pas déjà parti se termine tout seul |
| Alarme | Position perdue, après un arrêt d'urgence par exemple : refais `$H` |

## Une molette à écran, plus tard

Il existe une molette à écran pour FluidNC, **FluidDial**, sur un M5Stack Dial. Je n'ai vérifié ni son branchement sur cette carte, ni son prix : commence avec le téléphone.

## Le fichier `config.yaml`

Il est aussi dans `affleureuse/firmware/config.yaml`.

<!-- config -->

## Changer le logiciel par Wi-Fi

Le câble USB ne sert que la **première fois**, pour installer FluidNC. Ensuite, tout passe par le Wi-Fi, depuis la page de FluidNC : bouton **Fraise**, puis **Page de FluidNC** dans l'application.

| Quoi | Comment |
|---|---|
| **Les réglages** (`config.yaml`) : vitesses, courses, broches | Télécharge le fichier plus haut dans cette page, envoie-le dans les fichiers de la carte (mémoire interne, pas la carte SD), puis redémarre-la |
| **FluidNC lui-même** | Bouton de mise à jour de la page de la carte, avec le fichier `firmware.bin` de la version « wifi » |
| **L'application** | Télécharge le nouvel `index.html.gz` plus haut, et envoie-le comme à l'étape 3 de « Mettre la page sur la carte » |

- Affleureuse **débranchée**, et rien d'autre en route. **Ne coupe pas le courant** pendant une mise à jour de FluidNC.
- Garde une copie de l'ancien `config.yaml`. Après un mauvais fichier, la carte démarre en alarme, mais sa page marche d'habitude encore : renvoie l'ancien. Sinon, il reste le câble USB.
- Après chaque envoi : `$H`, puis vérifie les deux zéros.
