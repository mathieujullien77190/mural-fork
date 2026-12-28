# Logiciel

La carte reçoit [FluidNC](http://wiki.fluidnc.com/), comme la V2 et la table d'affleureuse. Les dessins se préparent dans [LightBurn](https://lightburnsoftware.com/) (payant) ou [LaserGRBL](https://lasergrbl.com/) (gratuit), réglés pour une machine **GRBL**.

> **Jamais essayé.** Le fichier plus bas suit l'exemple officiel de la carte et la documentation, mais il n'a tourné sur aucune machine. **Premiers essais module débranché.**

## Installer

1. Installe FluidNC depuis un navigateur, avec [son installateur](https://installer.fluidnc.com/).
2. Envoie le fichier ci-dessous sous le nom `config.yaml`.
3. Redémarre, lis les messages : aucune erreur.
4. Dans le logiciel de dessin : zone de **1 660 × 850 mm**, origine **devant à gauche**, puissance maximale `S1000`.

## Un travail

1. Lance la carte, puis la prise d'origine (`$H`), capot fermé, clé retirée.
2. Ouvre, pose la plaque, glisse la jauge entre le bois et le module, serre les molettes.
3. Ferme. Fais le tour du dessin **laser éteint** pour voir qu'il tient sur la plaque.
4. Aspiration, pompe, puis la clé, en dernier.
5. Lance, et **reste devant**.

- **Les trous d'abord, le tour après** : sinon la pièce bouge avant d'être finie.
- Utilise `M4`, pas `M3` : la puissance baisse quand la tête ralentit, les coins brûlent moins.
- Ouvrir le capot met en pause et coupe le laser. Referme, puis reprends (`~`) : la coupe garde une marque à cet endroit.

## Vitesses de départ

<!-- vitesses -->

**Ce sont des estimations prudentes**, sous les chiffres du fabricant. Avec un laser neuf et du bon bois, tu iras plus vite. La colle du contreplaqué change tout d'une plaque à l'autre : pour chaque plaque, fais le travail **Carrés d'essai** et note ce qui passe.

Pour l'épaisseur de 15 mm : le fabricant annonce une seule passe à 200 mm/min à 40 W. J'en compte deux, comme tu l'imaginais.

## Le fichier `config.yaml`

Il est aussi dans `laser/firmware/config.yaml`.

<!-- config -->
