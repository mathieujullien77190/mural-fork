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
| Prix | Déjà commandé | Environ 305 à 325 € de plus |

## Pourquoi pas tout le mur

- **À gauche**, il faut loger le moteur, la plaque et le bout du rail : 24 cm perdus, car les feutres sont à droite du montant.
- **En haut et en bas**, le chariot du feutre s'arrête contre les moteurs des rails.
- **Les quatre feutres** ne sont pas au même endroit : on ne compte que ce que tous atteignent. La croix coûte 3 cm dans chaque sens.
- Les bandes qui restent se finissent à la main, ou en retournant le chariot des feutres pour l'autre côté.

## D'où viennent les chiffres

- **Poids** : le profilé est compté à 1,2 kg par mètre, le poids du lot vendu. Le reste est estimé.
- **Moteurs** : même couple que pour la V1. On ne compte que la moitié en mouvement, et 6 N de frottement supposé.
- **Flexion** : le montant est calculé d'un seul morceau. Le joint le rend plus souple : d'où la plaque de bois de 9 mm, aussi raide que 3 mm d'acier.
- **Durée d'un dessin** : accélérations et virages compris, comme les calcule FluidNC.

## Les vraies inconnues

1. **La planéité du mur.** Le montant reste droit, pas le mur. Au-delà de quelques millimètres de creux, le feutre ne touche plus : c'est au ressort de rattraper. À mesurer avec une grande règle avant tout achat.
2. **Les joints des rails.** Une marche de 0,2 mm se voit dans le trait.
3. **Le bruit et les vibrations** à 200 mm/s. On peut toujours ralentir.
