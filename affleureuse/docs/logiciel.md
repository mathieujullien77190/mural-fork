# Logiciel

La carte reçoit [FluidNC](http://wiki.fluidnc.com/), comme la V2. La butée est l'axe `X`, la hauteur l'axe `Z`. Tu règles depuis un téléphone ou un ordinateur, par Wi-Fi.

> **Jamais essayé.** Le fichier suit l'exemple officiel de la carte et la documentation, mais il n'a tourné sur aucune machine.

> **Ne règle que fraise arrêtée.** Les moteurs peuvent bouger pendant que l'affleureuse tourne : rien ne l'empêche. C'est à toi de l'arrêter d'abord.

## Installer

1. Installe FluidNC depuis un navigateur, avec [son installateur](https://installer.fluidnc.com/).
2. Envoie le fichier ci-dessous sous le nom `config.yaml`.
3. Redémarre, et lis les messages : aucune erreur.

## À chaque mise en route

1. Lance la prise d'origine (`$H`) : la fraise rentre sous la table, puis la butée va au fond et se remet d'équerre.
2. **Zéro de la hauteur**, à refaire à chaque changement de fraise. Affleureuse **débranchée**, pose la plaque de métal à plat sur l'anneau et la pince crocodile sur la fraise. Envoie :
   `G21 G91 G38.2 Z50 F60`, puis `G10 L20 P1 Z0`, puis `G90`.
   La fraise monte, touche la plaque, et s'arrête. **Tiens la plaque appuyée** du bout des doigts sur ses bords : si le contact ne marche pas, elle se soulève au lieu de forcer. Arrête alors tout de suite.
3. Retire la plaque et la pince crocodile.

## Zéro de la butée, une seule fois

1. Fais une feuillure de 8 mm dans une chute, avec la commande donnée par la page **Vue 3D et réglages**.
2. Mesure sa vraie largeur. Trouvé 8,3 au lieu de 8 : la butée est 0,3 mm trop loin.
3. Envoie `G10 L20 P1 X…` avec la position affichée **plus** l'écart, ici 2 + 0,3 = `X2.3`. Refais une coupe pour vérifier.

## Régler

1. Page **Vue 3D et réglages** : choisis le travail, tape la fraise et les cotes. Le modèle se place, et la commande s'écrit.
2. **Copie** la commande, colle-la dans la page de FluidNC, envoie.
3. Serre les deux molettes de la butée, puis mets l'affleureuse en route.
4. Pour la passe suivante, **fraise arrêtée**, change seulement `Z`.

**Desserre les molettes** avant de bouger la butée : sinon les moteurs forcent et perdent leur place. Refais alors `$H`.

Les réglages gardés restent dans **ce navigateur**. FluidNC a aussi des boutons à toi (macros) pour les plus courants.

## Changer de fraise

1. Arrête et **débranche** l'affleureuse. Retire l'anneau.
2. Bouton **Changer de fraise** : recule d'abord la butée, puis monte. L'écrou de la pince sort au-dessus de la table. Avec la butée avancée, la fraise toucherait la vitre.
3. Change la fraise, enfonce sa queue d'au moins 20 mm, serre.
4. Redescends, **puis** remets l'anneau, et refais le zéro de la hauteur.

## Un écran sur la table, plus tard

Il existe une molette à écran pour FluidNC, **FluidDial**, sur un M5Stack Dial. Je n'ai vérifié ni son branchement sur cette carte, ni son prix : commence avec le téléphone.

## Le fichier `config.yaml`

Il est aussi dans `affleureuse/firmware/config.yaml`.

<!-- config -->
