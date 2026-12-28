# Mesures et calculs

Ce tableau suit les mesures du mur choisies dans la **Vue 3D**.

<!-- mesures -->

## Comment ça marche

Deux rails sont vissés au mur, un en haut et un en bas. Un montant roule dessus, de gauche à droite. Le feutre monte et descend le long du montant. Chaque point du mur, c'est donc deux nombres : à quelle distance de la gauche, et à quelle hauteur.

## Ce qui change par rapport à la V1

| | V1, robot à courroies | V2, portique |
|---|---|---|
| Plus grand dessin sur 300 × 280 cm | environ 200 cm de large | 266 × 244 cm |
| Avec des barres de 2 m, pour commencer | | 176 × 177 cm |
| Position | Pend, et penche sur les côtés | Tenu en haut et en bas, ne penche pas |
| Précision | Varie selon l'endroit | La même partout |
| Au mur | 2 clous | 2 rails de 3 m, à demeure |
| Couleurs | 1 feutre, à changer à la main | Pareil : la machine s'arrête à chaque couleur |
| Prix | Déjà commandé | Environ 250 à 270 € de plus, et la livraison du profilé |

## Pourquoi pas tout le mur

- **À gauche**, il faut loger le moteur, la plaque et le bout du rail : le côté du cadre aussi : 24 cm perdus, car le feutre est à droite du montant. À droite, 9 cm.
- **En haut et en bas**, le chariot du feutre s'arrête contre les moteurs des rails.
- Les bandes qui restent se finissent à la main, ou en retournant le chariot du feutre pour l'autre côté.

## D'où viennent les chiffres

- **Poids** : le profilé est compté à 0,8 kg par mètre, le poids donné par le vendeur. Le reste est estimé.
- **Moteurs** : même couple que pour la V1. On ne compte que la moitié en mouvement, et 6 N de frottement supposé.
- **Flexion** : le montant est calculé d'un seul morceau. Raideur du profilé prise sur les fiches de profilés du même poids ([TNUTZ](https://www.tnutz.com/product/exm-2040/), [80/20](https://8020.net/20-2040.html)) : 1,2 cm⁴ dans le sens mince, 4,5 cm⁴ dans le sens large. Avec des barres courtes, chaque joint le rend plus souple : d'où une plaque de bois de 9 mm derrière.
- **Durée d'un dessin** : accélérations et virages compris, comme les calcule FluidNC.

## Le poids

Les moteurs ne **portent** pas le montant : il est posé sur les roues du rail du haut. Ils ne font que le pousser de côté. Le feutre, lui, est équilibré par le contrepoids.

Tout le poids arrive donc sur les vis du rail du haut. Le calcul prend le pire cas : une seule vis porte tout ce qui roule. Même là, elle reste sous la limite de l'acier ordinaire. La **cheville**, elle, dépend du mur : compare la charge écrite sur sa boîte à celle du tableau.

## Aller plus vite ?

Pour un mur de 300 × 280 cm et le dessin de la montagne, en grand (environ 520 m de trait, 3 changements de feutre d'une minute compris). Rien n'a été essayé en vrai :

| Trait | Feutre levé | Accélération | Lever du feutre | Durée | Montant courbé au démarrage |
|---|---|---|---|---|---|
| **100 mm/s** | **200 mm/s** | **500 mm/s²** | **0,35 s** | **3 h 20** | **0,1 mm** |
| 100 mm/s | 200 mm/s | 500 mm/s² | 0,15 s | 2 h 45 | 0,1 mm |
| 200 mm/s | 400 mm/s | 500 mm/s² | 0,35 s | 2 h 50 | 0,1 mm |
| 200 mm/s | 400 mm/s | 2000 mm/s² | 0,35 s | 2 h 10 | 0,4 mm |
| 200 mm/s | 400 mm/s | 2000 mm/s² | 0,15 s | 1 h 40 | 0,4 mm |

- **Lever moins haut** : le servo monte de 8 mm : 3 mm pour rattraper la bague, 5 mm pour décoller la pointe. Avec 5 mm en tout, il a moins de chemin. Il faut un mur bien plat.
- **Le moteur du feutre est le premier à la peine** : 53 % de sa force, dont plus d'un quart pour la cordelette qui frotte. Avec une poulie sur roulement, il tomberait à 38 %.
- **Les moteurs du montant** ont de la marge : 24 %, et 41 % à 2000 mm/s².
- **À 400 mm/s**, le couple des moteurs baisse, et ce calcul n'en tient pas compte. C'est là que des moteurs plus forts pourraient servir.
- Le jeu des roues et l'élasticité des courroies ne sont pas comptés : c'est eux qui feront trembler le trait en premier.

## Les vraies inconnues

1. **La planéité du mur.** Le montant reste droit, pas le mur. Les deux ressorts du feutre doivent rattraper des écarts d'environ **3 mm**. Au-delà, il ne touche plus dans un creux ; sur une bosse de plus de **5 mm**, il frotte même levé. Avant tout achat, pose une grande règle bien droite du haut en bas, tous les 50 cm, et mesure les jours. Un mur penché n'est pas un problème : ce sont les creux et les bosses qui comptent.
2. **Les joints des rails**, seulement avec des barres courtes. Une marche de 0,2 mm se voit dans le trait.
3. **Le bruit et les vibrations** à 200 mm/s. On peut toujours ralentir.
