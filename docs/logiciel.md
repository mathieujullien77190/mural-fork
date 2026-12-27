# Logiciel

Le robot garde le **programme d'origine**. La version bois respecte ses cotes : entraxe des poulies de 89,5 mm, courroies à environ 41 mm du mur, butées à 40 mm. Un seul changement : les **marges**, réduites pour dessiner plus haut et plus large (voir « Marges réduites »).

## Installer le programme

1. Ouvre [l'installateur de Mural](https://getmural.me/firmware_flasher.html?board=mks-dlc32) dans **Chrome ou Edge**. Le lien est déjà réglé sur la carte MKS DLC32.
2. Branche la carte en USB, avec un câble qui transporte les données.
3. **Connect Device**, choisis le port, puis **Flash Firmware**. Attends `Firmware flashed successfully!`.

## Première mise en route

1. Mets la carte SD, puis allume. Si elle n'est pas au bon format, l'écran annonce `Formatting SD in 10s` : **éteins tout de suite si elle contient des fichiers**, sinon ils sont effacés.
2. L'écran affiche `SSID: Mural`. Connecte ton téléphone à ce Wi-Fi et donne le tien au robot.
3. Il redémarre et affiche son adresse. Ouvre `http://mural.local` ou cette adresse.

## Dessiner

1. **Retract Belts** : accroche les boucles aux vis de butée. Allume chaque moteur jusqu'à ce que la courroie soit rentrée et que le moteur force, puis coupe aussitôt.
2. **Distance Between Hangers** : la distance entre les deux clous, en millimètres, d'axe en axe. C'est la mesure la plus importante.
3. **Extend Belts** : les courroies se déroulent. Accroche les boucles aux clous quand c'est fini.
4. **Pen Calibration** : place le feutre tout près du mur sans le toucher, serre la vis à main, puis règle jusqu'au contact.
5. Choisis l'image : **SVG** pour des traits, **Raster** pour une photo.
6. Lance. La page ne répond plus pendant le dessin : c'est normal.

Protège le mur au premier essai avec une grande feuille.

## Régler la précision

Une seule fois, avec la roue dentée ⚙ de l'écran de distance :

1. Demande au robot de dérouler 1000 mm (**E-steps calibration**).
2. Mesure ce qui est vraiment sorti.
3. Donne les deux nombres à la page **Mon mur** : elle calcule le nouveau **Pulley diameter** à saisir.

## Marges réduites

Les pages **Mon mur** et **Simulation** comptent sur ces marges. Avec le programme d'origine, le même écart entre clous donne un dessin plus bas et moins large.

Installe d'abord le programme d'origine, comme plus haut, et vérifie que le robot marche. Ensuite :

1. Copie [nikivanov/mural](https://github.com/nikivanov/mural) sur l'ordinateur.
2. Dans `src/movement.h`, change deux nombres :

   ```cpp
   constexpr double safeYFraction = 0.15;  // 0.25 d'origine
   constexpr double safeXFraction = 0.15;  // 0.2 d'origine
   ```

3. Compile et envoie, carte branchée en USB (voir « Depuis les sources »).

L'interface du robot lit ces deux nombres dans le programme : rien d'autre à changer. Refais cette étape après chaque mise à jour par l'installateur, qui remet les marges d'origine.

## Depuis les sources

Il faut PlatformIO, Node et, sous Windows, un terminal Git Bash. Dans la copie du projet :

1. `npm install` dans le dossier `worker`, puis dans le dossier `ui`.
2. `pio run -e mks_dlc32 -t upload` à la racine.
