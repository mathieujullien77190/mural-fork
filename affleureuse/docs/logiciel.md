# Logiciel

La carte reçoit [FluidNC](http://wiki.fluidnc.com/), comme la V2. La butée est l'axe `X`, la hauteur l'axe `Z`. Tu règles depuis un téléphone ou un ordinateur, par Wi-Fi.

> **Jamais essayé.** Le fichier suit l'exemple officiel de la carte et la documentation, mais il n'a tourné sur aucune machine.

> **Téléphone derrière la fraise.** Son support est sur le carter d'aspiration : pour le toucher, ta main passe au-dessus de la fraise. Attends qu'elle soit **complètement arrêtée**.

> **Ne règle que fraise arrêtée.** Les moteurs peuvent bouger pendant que l'affleureuse tourne : rien ne l'empêche. C'est à toi de l'arrêter d'abord.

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
2. **Zéro de la hauteur**, à refaire à chaque changement de fraise. Affleureuse **débranchée**, pose la plaque de métal à plat sur l'anneau, **face lisse en dessous, écrou au-dessus**, le milieu au-dessus de la fraise, et la pince crocodile (fil bleu) sur la queue de la fraise, **par-dessous**, en passant la main par l'ouverture de devant. Envoie :
   `G21 G91 G38.2 Z50 F60`, puis `G10 L20 P1 Z0`, puis `G90`.
   La fraise monte, touche la plaque, et s'arrête. **Tiens la plaque appuyée** du bout des doigts sur ses bords : si le contact ne marche pas, elle se soulève au lieu de forcer. Arrête alors tout de suite.
   Dans la vue 3D, le bouton **Zéro en place** montre où vont la plaque et la pince.
3. Retire la plaque et la pince crocodile.

## Zéro de la butée, une seule fois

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

**Limite :** pour une feuillure, `Z` ne dépasse pas **24** et la fraise **20 mm** de diamètre. L'ouverture de la butée est petite, pour bien tenir la planche.

La page **Simulation** a un bouton pour chaque mouvement, et refuse ceux qui feraient toucher la butée.

**Desserre les molettes** avant de bouger la butée : sinon les moteurs forcent et perdent leur place. Refais alors `$H`.

FluidNC a des boutons à toi (macros) : gardes-y tes réglages les plus courants.

## Changer de fraise

1. Fraise arrêtée, retire l'anneau. Recule **d'abord** la butée, `G53 G0 X90`, **puis** monte, `G53 G0 Z55`. L'écrou de la pince sort au-dessus de la table. Avec la butée avancée, la fraise toucherait le protecteur.
2. Tape sur l'arrêt d'urgence, puis **débranche la table du mur**. Sans courant, la vis retient la hauteur, avec peu de marge : ne tire pas sur l'affleureuse.
3. Change la fraise : clé de **13** sur l'axe, clé de **19** sur l'écrou. Enfonce **toute la queue** dans la pince, comme le demande la notice, et serre. Sans fraise, ne serre l'écrou qu'à la main.
4. Rebranche, refais `$H` **butée toujours reculée**, **puis** remets l'anneau, et refais le zéro de la hauteur.

## Tes 12 fraises

Coffret Tivoly de 12, queue de 6 mm, diamètres lus au dos.

| Fraises | Sur cette table |
|---|---|
| Droites de 8, 10 et 16 mm ; à affleurer, queue d'aronde et en V de 12,7 mm ; à gorge de 15,8 mm | Passent dans l'anneau et dans l'ouverture de la butée |
| Chanfrein de 30 ; quart de rond de 31,8 ; à rainer de 32 ; doucines de 34,9 et 35 mm | **Interdites avec cette affleureuse** : sa plaque dit 25 mm au plus (« Dmax ») |

**5 de tes 12 fraises sont donc trop grosses** pour elle, sur cette table comme à la main. Pour les autres, lis la vitesse maximale écrite sur sa queue ou sa notice : l'affleureuse tourne **toujours à 32 000 tours par minute**. En dessous, ne l'utilise pas.

## L'application du téléphone

Elle montre la machine en 3D, dans sa position du moment, et trois mesures : hauteur de la fraise, distance de la butée, et largeur de la feuillure ou place de la rainure. Le téléphone de la **vue 3D** et de la **Simulation** affiche la même : bouton **Téléphone**, puis touche « Simple », « Fraise » ou « Machine » sur son écran.

La vue **Simple** n'a que deux grands nombres, sans 3D : la hauteur de sortie de la fraise, et la distance de la butée à l'**axe** de la fraise, le `X` de la carte. En dessous, la distance au **bord** de la fraise. L'application s'ouvre dessus, puis sur la dernière vue choisie.

- [Télécharger l'application Android](APK)
- [L'essayer ici, sans machine](app/index.html)

> **Jamais essayée avec la vraie carte.** Elle a marché dans un téléphone virtuel, avec une fausse carte qui répond comme FluidNC.

> **Les mesures viennent des moteurs, pas d'un palpeur.** Si un moteur force et perd des pas, l'écran ne le voit pas. Vérifie la première coupe au pied à coulisse.

Elle **regarde seulement** : aucun bouton ne fait bouger la machine. Elle ne sait pas si la fraise tourne : la carte ne le sait pas non plus.

1. Ouvre cette page sur le téléphone et télécharge le fichier. Android demande d'autoriser l'installation depuis le navigateur : accepte, installe, puis retire l'autorisation si tu veux.
2. Mets le téléphone et la carte sur le **même Wi-Fi**.
3. Dans l'application, **Réglages** : choisis la fraise montée, et l'adresse de la carte. Essaie d'abord `fluidnc.local` ; si rien ne vient, mets les nombres que ta box donne à la carte (`192.168…`).
4. À chaque changement de fraise, choisis la nouvelle : l'écran rappelle de refaire le zéro, jusqu'à ce qu'il soit refait.

| L'écran dit | Pourquoi |
|---|---|
| Cherche la carte… | Machine éteinte, autre Wi-Fi, ou mauvaise adresse |
| Carte perdue | Plus de réponse depuis 1,5 s : les mesures s'effacent |
| Alarme | Position perdue, après un arrêt d'urgence par exemple : refais `$H` |

Les mesures ne s'affichent que si la carte connaît sa position ; sinon, un tiret.

## Une molette à écran, plus tard

Il existe une molette à écran pour FluidNC, **FluidDial**, sur un M5Stack Dial. Je n'ai vérifié ni son branchement sur cette carte, ni son prix : commence avec le téléphone.

## Le fichier `config.yaml`

Il est aussi dans `affleureuse/firmware/config.yaml`.

<!-- config -->
