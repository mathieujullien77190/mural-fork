# Logiciel

Le programme de la V1 ne marche pas ici : il calcule pour un robot pendu. Le portique est une CNC classique, donc on prend [FluidNC](http://wiki.fluidnc.com/), gratuit et fait pour cette famille de cartes. Rien à programmer : un seul fichier de réglages.

> **Jamais essayé.** Ce fichier suit l'exemple officiel de la carte et la documentation, mais il n'a tourné sur aucune machine.

## Installer

1. Installe FluidNC sur la carte depuis un navigateur, avec [son installateur](https://installer.fluidnc.com/). **Cela efface le programme de la V1.**
2. Envoie le fichier ci-dessous sur la carte, sous le nom `config.yaml`.
3. Redémarre et lis les messages de démarrage : aucune ligne ne doit parler d'erreur.

## Dessiner

1. Page **Simulation** : choisis ton dessin, puis télécharge le fichier pour la machine.
2. Envoie-le par Wi-Fi depuis la page de FluidNC.
3. Lance la prise d'origine (`$H`) : les quatre feutres se lèvent, puis la machine va en haut à gauche.
4. Lance le fichier.

Pour essayer à vide, retire le capuchon seulement quand tout va bien.

## Les quatre feutres

Chaque servo est un axe : `Z`, `A`, `B` et `C`. `0` pose le feutre, `5` le lève. `G0 A0` pose donc le feutre 2.

- Le fichier du dessin décale la machine tout seul : les quatre couleurs tombent au même endroit.
- Il finit une couleur avant de passer à la suivante.
- Les couleurs viennent de ton SVG : chaque trait va au feutre le plus proche. Sans couleurs, choisis un feutre, ou les quatre en bandes.

**Premier réglage :** trace la même croix avec les quatre feutres. Elles doivent se superposer. Sinon, mesure l'écart : il se corrige dans `PENS`, dans `portique/src/calc/layout.ts`.

## Les réglages importants

| Réglage | Valeur | Pourquoi |
|---|---|---|
| `steps_per_mm` | 50 | 1600 pas par tour, 32 mm de courroie par tour |
| Vitesse de dessin | 100 mm/s | Écrite dans le fichier du dessin |
| `max_rate_mm_per_min` | 12000 | 200 mm/s, feutre levé |
| `acceleration_mm_per_sec2` | 500 | Baisse-la si le montant tremble |
| `max_travel_mm` | 2722 et 2440 | **À changer si ton mur n'a pas ces mesures** |
| `min_pulse_us`, `max_pulse_us` | 1000 et 2000 | Position posée et levée, à régler pour chacun des 4 servos |

Pour une ligne trop longue ou trop courte, corrige `steps_per_mm` : valeur actuelle × longueur voulue ÷ longueur mesurée.

## Le fichier `config.yaml`

Il est aussi dans `portique/firmware/config.yaml`.

<!-- config -->
