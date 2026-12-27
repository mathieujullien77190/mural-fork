# Mesures et calculs

Ce tableau suit les mesures du mur choisies dans la **Vue 3D**.

<!-- mesures -->

## Comment ça marche

Deux rails sont vissés au mur, un en haut et un en bas. Un montant roule dessus, de gauche à droite. Le feutre monte et descend le long du montant. Chaque point du mur, c'est donc deux nombres : à quelle distance de la gauche, et à quelle hauteur.

## Ce qui change par rapport à la V1

| | V1, robot à courroies | V2, portique |
|---|---|---|
| Plus grand dessin sur 300 × 280 cm | environ 200 cm de large | 269 × 241 cm |
| Position | Pend, et penche sur les côtés | Tenu en haut et en bas, ne penche pas |
| Précision | Varie selon l'endroit | La même partout |
| Au mur | 2 clous | 2 rails de 3 m, à demeure |
| Couleurs | 1 feutre, à changer à la main | 4 feutres, changés seuls |
| Prix | Déjà commandé | Environ 280 à 300 € de plus, et la livraison du profilé |

## Pourquoi pas tout le mur

- **À gauche**, il faut loger le moteur, la plaque et le bout du rail : 24 cm perdus, car les feutres sont à droite du montant.
- **En haut et en bas**, le chariot du feutre s'arrête contre les moteurs des rails.
- **Les quatre feutres** ne sont pas au même endroit : on ne compte que ce que tous atteignent. La croix coûte 3 cm dans chaque sens.
- Les bandes qui restent se finissent à la main, ou en retournant le chariot des feutres pour l'autre côté.

## D'où viennent les chiffres

- **Poids** : le profilé est compté à 0,8 kg par mètre, le poids donné par le vendeur. Le reste est estimé.
- **Moteurs** : même couple que pour la V1. On ne compte que la moitié en mouvement, et 6 N de frottement supposé.
- **Flexion** : le montant est calculé d'un seul morceau. Raideur du profilé prise sur les fiches de profilés du même poids ([TNUTZ](https://www.tnutz.com/product/exm-2040/), [80/20](https://8020.net/20-2040.html)) : 1,2 cm⁴ dans le sens mince, 4,5 cm⁴ dans le sens large. Avec des barres courtes, chaque joint le rend plus souple : d'où une plaque de bois de 9 mm derrière.
- **Durée d'un dessin** : accélérations et virages compris, comme les calcule FluidNC.

## Le poids

Les moteurs ne **portent** pas le montant : il est posé sur les roues du rail du haut. Ils ne font que le pousser de côté. Les feutres, eux, sont équilibrés par le contrepoids.

Tout le poids arrive donc sur les vis du rail du haut. Le calcul prend le pire cas : une seule vis porte tout ce qui roule. Même là, elle reste sous la limite de l'acier ordinaire. La **cheville**, elle, dépend du mur : compare la charge écrite sur sa boîte à celle du tableau.

## Aller plus vite ?

Pour un mur de 300 × 280 cm et le dessin de la montagne, en grand (environ 510 m de trait). Rien n'a été essayé en vrai :

| Trait | Feutre levé | Accélération | Lever du feutre | Durée | Montant courbé au démarrage |
|---|---|---|---|---|---|
| **100 mm/s** | **200 mm/s** | **500 mm/s²** | **0,35 s** | **3 h 15** | **0,1 mm** |
| 100 mm/s | 200 mm/s | 500 mm/s² | 0,15 s | 2 h 40 | 0,1 mm |
| 200 mm/s | 400 mm/s | 500 mm/s² | 0,35 s | 2 h 45 | 0,1 mm |
| 200 mm/s | 400 mm/s | 2000 mm/s² | 0,35 s | 2 h 05 | 0,5 mm |
| 200 mm/s | 400 mm/s | 2000 mm/s² | 0,15 s | 1 h 35 | 0,5 mm |

- **Lever moins haut** : le feutre monte de 5 mm. Avec 2 mm, le servo a moins de chemin. Il faut un mur bien plat.
- **Le moteur des feutres est le premier à la peine** : 64 % de sa force, dont plus d'un tiers pour la cordelette qui frotte. Avec une poulie sur roulement, il tomberait à 39 %.
- **Les moteurs du montant** ont de la marge : 24 %, et 44 % à 2000 mm/s².
- **À 400 mm/s**, le couple des moteurs baisse, et ce calcul n'en tient pas compte. C'est là que des moteurs plus forts pourraient servir.
- Le jeu des roues et l'élasticité des courroies ne sont pas comptés : c'est eux qui feront trembler le trait en premier.

## Les vraies inconnues

1. **La planéité du mur.** Le montant reste droit, pas le mur. Au-delà de quelques millimètres de creux, le feutre ne touche plus : c'est au ressort de rattraper. À mesurer avec une grande règle avant tout achat.
2. **Les joints des rails**, seulement avec des barres courtes. Une marche de 0,2 mm se voit dans le trait.
3. **Le bruit et les vibrations** à 200 mm/s. On peut toujours ralentir.
