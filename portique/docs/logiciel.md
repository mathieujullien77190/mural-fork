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
3. Lance la prise d'origine (`$H`) : le feutre se lève, puis la machine va en haut à gauche.
4. Lance le fichier. Le chariot vient à 1,30 m du sol et attend : mets le premier feutre, puis reprends.

Pour essayer à vide, retire le capuchon seulement quand tout va bien.

## Changer de feutre

Le servo est l'axe `Z` : `0` pose le feutre, `5` le lève.

- Le fichier finit une couleur avant de passer à la suivante : 3 changements pour un dessin de 4 couleurs.
- À chaque couleur, la machine lève le feutre, vient à **1,30 m du sol** et s'arrête (`M0`). Change le feutre, rebouche l'ancien, puis appuie sur **Reprendre** dans la page de FluidNC. Le message dit quelle couleur mettre.
- **Laisse le courant** pendant la pause : ce sont les moteurs qui gardent la place. Ne pousse pas le chariot.
- Les couleurs viennent de ton SVG : chaque trait va à la plus proche des quatre. Sans couleurs, tout se fait avec un seul feutre.

**Premier réglage :** trace une croix, retire le feutre, remets-le, et retrace la même croix. Les deux doivent se superposer. Fais pareil avec chaque feutre.

## Les réglages importants

| Réglage | Valeur | Pourquoi |
|---|---|---|
| `steps_per_mm` | 50 | 1600 pas par tour, 32 mm de courroie par tour |
| Vitesse de dessin | 100 mm/s | Écrite dans le fichier du dessin |
| `max_rate_mm_per_min` | 12000 | 200 mm/s, feutre levé |
| `acceleration_mm_per_sec2` | 500 | Baisse-la si le montant tremble |
| `max_travel_mm` | 1764 et 1770 | Pour trois barres de 2 m. **À changer avec d'autres longueurs** |
| `min_pulse_us`, `max_pulse_us` | 1290 et 1714 | Position posée et levée : 8 mm. À régler sur ton servo, ressorts décrochés |

Pour une ligne trop longue ou trop courte, corrige `steps_per_mm` : valeur actuelle × longueur voulue ÷ longueur mesurée.

## Le fichier `config.yaml`

Il est aussi dans `portique/firmware/config.yaml`.

<!-- config -->
