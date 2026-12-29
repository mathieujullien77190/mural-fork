# Robots dessinateurs

Cinq projets séparés, une page chacun, et un accueil (`index.html`) :

- `courroies/` : **V1**, robot pendu à deux courroies (d'après nikivanov/mural, CC BY-NC 4.0, carte MKS DLC32) en contreplaqué de 3 mm. Pièces commandées. La découpe se fait dans le projet voisin `../cnc`.
- `portique/` : **V2**, montant qui roule entre deux rails. À l'étude, rien n'est acheté ni essayé.
- `affleureuse/` : table d'affleureuse à deux réglages motorisés. À l'étude, rien n'est acheté ni essayé.
- `scie/` : châssis, rallonges et guide motorisé pour une scie sur table Bosch GTS 10 J. À l'étude, rien n'est acheté ni essayé.
- `laser/` : découpeuse laser fermée, diode de 60 W, pour des plaques de 1600 × 800. À l'étude, rien n'est acheté ni essayé.
- `lib/` : bibliothèque partagée.

**Séparation** (`scripts/check-separation.mjs`) : un projet n'utilise jamais un fichier de l'autre. Ce qui sert à plusieurs va dans `lib/`, et s'utilise par une entrée `#lib/…` (déclarée dans `package.json`, `imports`), jamais par un chemin relatif. `lib/` ne connaît aucun projet. Un changement dans `lib/` les touche tous : tout contrôler.

Langue : français (interface, commentaires, docs), code en anglais. Commits : Conventional Commits en anglais, faits par l'utilisateur, jamais de co-auteur ni de mention de l'assistant.

## Commandes

`npm run dev` (port 5174), `npm run typecheck`, `npm run check` (séparation, puis `check:courroies`, `check:portique`, `check:affleureuse`, `check:scie` et `check:laser`), `npm run build` : les trois derniers après tout changement. Chaque push sur `main` met le site en ligne (`.github/workflows/pages.yml`). L'utilisateur regarde le rendu lui-même : ne pas ouvrir de navigateur, ne pas affirmer qu'un rendu est bon.

## V1, `courroies/`

Les chemins de cette partie partent de `courroies/`.

| Chemin | Rôle |
|---|---|
| `scripts/wood.mjs` | **Source des pièces** → `wood/parts.json` (généré, ne pas modifier à la main) |
| `scripts/export-cnc.mjs` | `wood/parts.json` sans `group` → projet voisin `cnc/models/mural.model.json`, bois seul |
| `scripts/check.mjs` | Contrôle des calculs, des pièces, de la notice et de l'export |
| `scripts/cad/` | `slices.py` → `slices.json` (coupes des .3mf d'origine) ; `modules.py` → `../lib/cad/modules.glb` (modules tirés de la STEP). Python, à relancer seulement si la CAO change |
| `src/calc/` | Calculs sans interface : `kinematics.ts` (équilibre, longueurs), `wood.ts` (noms, masse) |
| `src/scene.ts` | Scène three.js : vue libre et étapes ; `parts.ts` liste ce qui se montre |
| `src/modules.ts`, `wood.ts` | Écran et trajet des courroies ; planches extrudées |
| `src/wall.ts` | Page « Mon mur » |
| `src/sim.ts`, `stage.ts` | Page « Simulation » : commandes ; clous, courroies et dessin en 3D. Trajet et durée : `src/calc/drawing.ts` |
| `docs/*.md` | Textes affichés dans l'app |

### Règles

- Repère du robot (mm) : x droite, y = hauteur depuis le mur, z vers le bas du robot (prises). Contour des pièces : u droite, v bas.
- Jamais de jeu ajouté entre les pièces sans demande. Seule exception, demandée : 0,2 mm autour des écrous (`NUT_PLAY` dans `wood.mjs`).
- Cotes imposées par le programme d'origine (`FIRMWARE` dans `kinematics.ts`) : entraxe des poulies 89,5 mm, poulie à 41 mm du mur, butée à 40 mm.
- Marges du dessin (`MARGINS` dans `kinematics.ts`) : 15 % en haut et sur les côtés, choix de l'utilisateur, au lieu de 25 % et 20 %. Le programme du robot doit avoir les mêmes (`docs/logiciel.md`, `npm run check`).
- `docs/montage.md` : un `##` par étape, suivi de `<!-- bois: groupe:0-3, …; modules: …; vis: …; cache: …; vue: iso -->`. Chaque pièce, chaque module et chaque lot de vis posés exactement une fois (`npm run check`).
- Aucune vis dans le bois nu : chaque vis prend dans un écrou M3 prisonnier (`nutHole` dans `wood.mjs`, `NUTS` dans `screws.ts`) ou dans un moteur (`npm run check`). Pas de soudure non plus : fils Dupont.
- Vis : `src/calc/screws.ts` (places, longueurs) ; les quantités de `docs/achats.md` doivent suivre (`npm run check`).
- Fils : `src/calc/wires.ts` (broches du plan officiel, trajets), dessinés par `src/wires.ts` ; doit suivre le tableau de `docs/cablage.md` (`npm run check`).
- Les noms des pièces (`nameParts`) doivent rester ceux de `numberPanels` du projet CNC : ils sont gravés.
- Goujons (`dowel`, `dowelHole` dans `wood.mjs`) : lamelle de 3,4 mm, trou de 3 × 3 mm, comme le skill `goujon` du projet CNC, mais dans la catégorie de leur pile. Pas dans les parois du fond, le capot ni les colonnes de la plaque des moteurs : bois trop mince.
- Crans des pièces debout (`teeth`, `toothed` dans `wood.mjs`) : règles du skill `cranter-plaques` du projet CNC, cotes nominales ; le serrage de 0,4 mm est fait par ce projet (`snugDepths`).
- Après un changement du bois : `npm run wood`, puis `npm run export-cnc`.
- Câblage du servo : la broche V de la prise TTL sort du 12/24 V. Ne jamais supprimer cet avertissement.

## V2, `portique/`

| Chemin | Rôle |
|---|---|
| `src/calc/layout.ts` | **Source des cotes** : implantation pour un mur donné, coupes, courroies. Le reste en découle |
| `src/calc/motion.ts` | Réglages de la machine, trajet et durée |
| `src/calc/forces.ts`, `gcode.ts`, `summary.ts` | Efforts et flexion ; fichier pour FluidNC ; tableau des mesures |
| `src/calc/relief.ts` | Mur d'essai bosselé (3 mm), plat sous les rails ; le feutre et le trait le suivent dans la vue 3D |
| `src/calc/screws.ts`, `colors.ts` | Vis et chevilles (tableau de la page Achats) ; feutre de chaque trait |
| `src/machine.ts`, `scene.ts`, `sim.ts` | Machine en 3D et fiches des pièces ; mur, caméra, trait ; page « Simulation » |
| `firmware/config.yaml` | Réglages FluidNC, affichés dans la page « Logiciel » ; doivent suivre `MACHINE` et les cotes (`npm run check`) |

- Repère du mur (mm) : x droite, y vers le bas depuis le plafond, z vers soi (0 = le mur).
- Ce qui n'a pas été essayé en vrai doit rester annoncé comme tel dans les textes.
- L'avertissement du servo (prise TTL, 12/24 V) vaut aussi ici. Signal du servo sur TTL `S` (`gpio.32`), comme la V1, 5 V et masse sur la prise Probe.
- Cadre fermé : deux côtés (`cotes`, `SIDE` dans `layout.ts`) vissés aux bouts taraudés des rails, percés ensemble, jamais vissés au mur. Ils restent hors de la course des chariots.
- Bois : pas d'empilement profond (plus de 4 couches). Ce qui s'éloigne du mur se fait en plaques debout, perpendiculaires, crantées dans les plaques à plat (`upright3` dans `machine.ts`).
- Un seul feutre (`HOLDER` dans `layout.ts`), changé à la main : le G-code s'arrête (`M0`) à chaque couleur. `travel` : course du milieu du chariot ; `area` : zone que le feutre atteint. La version à quatre feutres en croix est dans l'historique (`fcd71d8`).

- Les pièces achetées sont dessinées aux cotes de leur fiche (`docs/achats.md`) : plaque percée du kit de roues, excentriques, contacts, anneaux, ressorts, pignon et crémaillère en laiton (`gear.ts`). Changer de produit : reprendre ses cotes.
- Goujons (`dowel` dans `machine.ts`) dans les piles qui doivent tomber juste : plaques des rails et cale du moteur, berceau du servo, bague. Lamelle de 3,4 mm, trou de 3 × 3 mm, au ras.
- `scripts/collisions.mjs` construit la vraie machine 3D et cherche les pièces qui se traversent. Un nouveau contact voulu s'ajoute à `ALLOWED`. Les câbles (`sheath` dans `machine.ts`) ne touchent ni pièce ni autre câble ; leurs prises (`SOCKETS` dans `#lib/hardware`) suivent `docs/cablage.md`.

## Table, `affleureuse/`

| Chemin | Rôle |
|---|---|
| `src/calc/layout.ts` | **Source des cotes** : affleureuse, pièces du commerce, courses |
| `src/calc/plates.ts` | **Source des planches** : contours et trous ; la 3D, les plans de découpe et les contrôles en sortent |
| `src/calc/rack.ts` | Râtelier : les 12 fraises de l'utilisateur (coffret Tivoly), cotes du dos du coffret, queue estimée |
| `src/calc/cables.ts` | Câbles : broches, fiches et trajets ; doit suivre `docs/cablage.md` (`npm run check`) |
| `src/calc/mains.ts` | 230 V : arrêt d'urgence, multiprise, câbles et leur longueur ; doit suivre `docs/cablage.md` |
| `src/router.ts`, `src/mains.ts` | Affleureuse d'après ses photos ; pièces du 230 V et pieds, en 3D |
| `src/calc/bolts.ts`, `sheets.ts` | Vis, une par une ; plans de découpe, à sa demande : planches de 800 × 600 (`BOARD`), coupées à la scie en quatre morceaux qui entrent dans sa machine, pièces groupées par partie (`GROUPS`) ; page Découpe et fichiers par morceau retirés à sa demande : il lui faut un autre format, à voir |
| `src/calc/setup.ts`, `forces.ts`, `summary.ts` | Du travail voulu aux deux positions et à la commande ; efforts ; tableaux |
| `src/calc/moves.ts`, `sim.ts` | Page « Simulation » : un bouton par mouvement, et par réglage à la main (protecteur, cales de côté, pieds), sans barre d'avancement, à sa demande ; positions interdites. L'application commande la machine ; la colonne ne garde que les gestes à la main et des raccourcis. Pendant « Trouver les zéros », la machine fait les gestes demandés (`stageOf`, `machine.show`), à sa demande ; la vue ne bouge jamais seule et rien ne se cache, à sa demande. N'ouvrir aucune page à côté |
| `src/stage.ts`, `scripts/check-zeros.mjs` | Mise à zéro de la Simulation : ce que la machine montre à chaque étape ; contrôle de toute la chaîne, de l'application à la 3D : les deux guides en entier, les boutons, les arrêts |
| `src/zero.ts` | Plaque de zéro sous le protecteur ; pinces, rangées ou en place ; leurs deux fils, de la carte jusqu'au bout |
| `src/dimensions.ts` | Bouton « Dimensions » : cotes d'encombrement, mesurées sur le modèle ; dessin par `createDimensions` de `#lib/three` |
| `src/app/`, `app/` | Application du téléphone, en React et TypeScript, à sa demande : une page web donnée par la carte, plus d'application Android, à sa demande. `components/` (un dossier par composant), `helpers/` : `state.ts` (messages de FluidNC, mesures), `link.ts` (Wi-Fi), `door.ts` (par où elle parle : Wi-Fi, ou page qui la contient), `controller.ts` (état et boutons, sans dessin) ; écran noir dans l'onglet Vue 3D, à sa demande ; `app/build.mjs` : `index.html.gz`, le fichier pour la carte, où Preact remplace React faute de place (192 Ko, dont 110 pour FluidNC) ; `app/fake-board.mjs` : la carte simulée, par le Wi-Fi |
| `src/board.ts`, `src/phone.ts` | Une seule application, à sa demande : jamais de copie ni de version à part pour la Simulation. `board.ts` : carte simulée, qui reçoit et répond les mêmes lignes que FluidNC et fait bouger la 3D ; `phone.ts` : la vraie page de l'application dans une iframe, posée en 3D sur l'écran du téléphone, vue par un trou dans l'image (`holes` de `createStudio`) |
| `src/machine.ts`, `scene.ts`, `main.ts` | Machine en 3D et fiches ; vue ; pages |
| `firmware/config.yaml` | FluidNC : X la butée (deux moteurs), Z la hauteur ; doit suivre les cotes (`npm run check`) |

- Repère (mm) : x droite, y haut, z vers soi. Origine : axe de la fraise, au ras du plateau. Planches écrites à hauteur 0 et butée 0. Contreplaqué de 10 mm partout (`PLY` dans `layout.ts`), choix de l'utilisateur : collier en quatre couches. Rien ne dépasse 390 × 310 mm : la zone de sa machine, 400 × 320, moins 5 mm de chaque côté (`SHEET` dans `sheets.ts`) : les grandes planches sont en deux couches collées et goujonnées, en morceaux aux joints décalés (`doubled` dans `plates.ts`), deux dehors et trois dedans quand c'est possible. Plateau sans goujon, choix de l'utilisateur ; dessus en 5 morceaux, dont une plaque de 390 × 310 autour de la fraise.
- `ROUTER` : corps de 65,3 mm (205 mm de tour) sur 82 mm de haut, mesurés par l'utilisateur ; bout de la pince, partie noire et moyeu (`collet`, `keys`, `hub`) lus sur deux photos, à 3 mm près ; tête et longueurs (`body`, `green`, `length`, `straight`) calculées sur sa photo le long d'une règle, à 3 à 5 mm près ; trou du collier de 66 et fente de 5 (`COLLAR_HOLE`), l'écart est rattrapé au serrage, à sa demande ; le reste estimé sur ses photos ou tiré de la notice. Le dire dans les textes tant qu'il n'a pas mesuré. La plaque interdit les fraises de plus de 25 mm (`maxBit`) : ne jamais retirer cet avertissement. La notice interdit aussi l'usage « dans un support » : l'encadré qui le disait a été retiré à sa demande, il garde cette affleureuse en connaissance de cause ; une ligne le rappelle dans `docs/a-faire.md`.
- Anneau (`INSERT`) : en force, sans vis, à sa demande. Garder l'avertissement : il doit être serré.
- Collier : les deux équerres traversent les quatre couches et les alignent, sans tourillon, à sa demande.
- Niche (`NICHE`) : carte et multiprise rentrées dans le dos du caisson, cloison entre les deux, câbles derrière le module, à sa demande. Rien ne dépasse du plateau, ni derrière ni devant (arrêt d'urgence en retrait), à sa demande. Plaque de zéro collée sous le protecteur, à son idée (`ZERO`, `GAUGE`), jamais pliée, collée contre la butée et de toute la largeur de la tablette (150 mm, comme la plaque vendue), coins carrés, à sa demande, tenue par la colle, à sa demande, avec une seule vis M3 × 30 de la boîte, vissée dans le métal par le dessus, au milieu, loin des molettes, à sa demande, dont le haut sert de prise à la pince noire ; garder le contrôle avant chaque séance, elle est au-dessus de la fraise ; protecteur baissé, son dessous est pile à 0. Fil noir : il pend sous la table et ressort par un petit trou du plateau (`GROUND`) ; on le tire pour pincer la vis de la plaque, puis il redescend, rien à enrouler, à sa demande. Les versions d'avant (ronde, carrée à coin plié, rangée dans le bandeau) sont abandonnées. Pince bleue rangée sur une languette sous le plateau, près de la fraise (`REST`), à sa demande ; son fil monte contre le fond avec le noir, puis suit le dessous du plateau (`RUNS.blue`, `RUNS.top`), à sa demande. Couvercle aux coins ronds, en force, sans vis, avec un trou pour le tirer, à sa demande. Crochets à câbles en bois (`hooks` dans `plates.ts`), à sa demande : ouverts, pour le 230 V seulement ; plus aucun fermé, à sa demande ; les câbles de la hauteur passent dans le dos du module (`LIFT_WIRES`). Seul l'enrouleur rond de la rallonge (`REEL`) dépasse derrière, collé sans percer le dos, à sa demande. Fils de 20 V et moins sans gaine, d'un seul tenant, sans se croiser ni tourner serré, à sa demande : contrôlé par `npm run check`. Le 230 V garde sa gaine. Câbles de la carte (`RACK` dans `cables.ts`, `COIL` dans `plates.ts`) : ils entrent tous au même endroit, montent contre le mur de la niche, jamais devant la carte, et le surplus, à la longueur vendue (`SOLD`), s'enroule sur une tablette au-dessus d'elle, d'un mur à l'autre, sans serflex, à sa demande ; elle est ouverte devant, avec sept encoches, une par câble, larges mais avec assez de bois entre elles, à sa demande. Trous de 5 mm pour des serflex éventuels, à sa demande : six dans le fond, quatre dans le mur de part et d'autre des câbles. Fil rouge des contacts dessiné jusqu'à sa broche 5 V, à sa demande : ne jamais retirer le test au multimètre avant de le brancher. Petits U de 3 mm (`CLIP`, `RUNS`, `HELD` dans `plates.ts`), une seule taille pour tous les câbles, qu'il coupe à part, hors des plans de découpe, à sa demande : ils tiennent les câbles contre les parois, avec un U juste avant et un juste après chaque angle. Aucun au-dessus de la niche : il ne pourrait pas les coller, les deux câbles de droite y sont posés, puis rejoignent la descente commune au fond, à gauche de la niche. Câble 20 V par la cloison, à sa demande, le surplus roulé derrière. Câble de l'affleureuse : 1,80 m, mesuré par lui (`CORD.length`), le surplus roulé devant la niche (`SPOOL`). Tous les câbles sont dessinés à la longueur vendue ou presque, à sa demande, et chaque serflex passe par ses trous : deux au mur, deux pour le câble 20 V roulé (`POWER_TIES`), deux pour celui de l'affleureuse. Pas d'établi dessiné : il veut regarder par-dessous. USB du téléphone : prise USB-C encastrée dans le plateau, en face de lui (`PHONE_HOLE`), et câble court, à sa demande. Quatre pieds réglables (`FEET`), leurs cales 1 cm plus haut que le bas du cadre et encastrées dans sa couche de dedans, à sa demande ; `BENCH` est l'établi, `TABLE.floor` le bas du caisson.
- Vis : jamais dans le bois, toutes serrées, une rondelle sous chaque écrou, à sa demande (`npm run check`). Blocage de la butée (`LOCK`), à son idée : deux vis dans la semelle qui poussent sur le plateau, tenues par des écrous à griffes ; desserrées, elles ne touchent rien, pour ne pas freiner les moteurs ; un contact sous chaque molette (`LOCK_SWITCH`), à son idée, les deux en parallèle, dit à l'application que la butée est bloquée (`held`), et elle ne bouge plus : prise I2C, `SCL` (`gpio.4`) et `G`, lue comme `macro0_pin` à macro vide (lettre `0` dans `Pn:`), jamais de 5 V dessus, `SDA` vide : ne jamais retirer cet avertissement ; deux connecteurs à levier (Wago) collés contre le dos de la butée, presque en face du trou, sans jamais couvrir la rainure du protecteur, et deux fils seulement jusqu'à la carte, à travers les équerres et le carter (`LOCK_LANE`), sans tube pour l'instant, puis tout droit jusqu'au trou du plateau, où ils coulissent, le mou pendu dans la niche (`lockDrop`), à sa demande ; plus de bouton « Bloquer » dans l'application, il reste dans la Simulation, où il tourne les molettes ; plus jamais sur les côtés. Réglages à la main : tous en M6, la même molette partout, tête à six pans coulissant dans une rainure de la couche de derrière (`GROOVE`), sans vis spéciale, et le bout qui dépasse le moins possible, à sa demande. Page Achats : une seule liste, à sa demande, numérotée, sans les outils ; le tableau des vis est au bout de la page Montage ; il dit ce qu'il a déjà et on l'enlève. Prix seulement pour les produits en lien, à sa demande.
- Les pièces achetées sont dessinées aux cotes et à l'aspect de leur fiche. Changer de produit : reprendre les siens.
- Encadrés rouges (`>`) : seulement pour un vrai danger, à sa demande. Ce qui reste à mesurer, décider ou essayer va dans `docs/a-faire.md` (page « À faire ») : tenir cette liste à jour.
- La carte ne commande jamais l'affleureuse (230 V). Arrêt d'urgence du commerce, devant à droite, à sa demande : un seul câble au mur, puis l'arrêt, puis la multiprise (affleureuse et chargeur). Que des fiches, aucun fil de 230 V à câbler (`src/calc/mains.ts`). Ne jamais retirer les avertissements de sécurité.
- Clés de la pince pendues sur le côté gauche, pas devant, sur deux tourillons de 6 mm (`HANGERS`), à sa demande ; cotes lues sur sa photo.
- Course de la hauteur plus longue que le besoin (−30 à 65), à sa demande : fraise sortie de 20 à 60 mm (`STICKS`). Anneau en place, jamais au-dessus de `LIFT.ring`. Dans l'application, il choisit une sortie max et une rentrée min, comptées à la pointe (`limits`), et deux boutons en deux appuis, « Changer la fraise » (butée reculée, puis tout en haut) et « Ranger » (tout en bas), à sa demande (`trip`).
- Ordre pour changer de fraise : la butée recule (`FENCE.clear`), puis la fraise monte ; sinon elle touche le protecteur.
- Protecteur : descend jusqu'à la table, à sa demande ; tablette de 60 mm de profondeur, à sa demande (`GUARD_DEEP`) ; la règle de `moves.ts` en dépend. Deux petites cales de côté aux bouts de la butée, un seul axe chacune, et qui descendent jusqu'à la table (`PRESSER`, `BLOCKS`) et s'enlèvent par le haut, fente ouverte, à sa demande ; le protecteur aussi. Butée jusqu'à −20, à sa demande. Le dessus du cadre du téléphone est au ras du haut de la butée, à sa demande (`FENCE_TOP`). Devant de la butée le plus lisse possible, à sa demande : cinq goujons en haut, aucun en bas, et les tenons dans la couche de derrière seulement.
- Application : ni « Pas », ni « au-dessus de la table », ni « de l'axe de la fraise » à l'écran, à sa demande ; garder « sous la table ». Une seule vue, sans 3D, à sa demande : deux mesures, et des boutons pour monter, descendre, avancer, reculer, sans flèches, un pas pour chacune des deux (pas de 10 mm pour la fraise). Plus de « Ici = 0 », à sa demande, ni de bouton qui va à 0 : les zéros se font par le guide, ouvert par un bouton de l'écran principal. Ni diamètre ni bord de la fraise, à sa demande : la sortie, et la distance au centre ; `clash` compte toujours la plus grosse fraise permise. Elle n'envoie que `?`, un petit déplacement `$J=` d'un axe vers un point fixe, les deux recherches fixes de `guide.ts` (`RISE` et `ADVANCE`, `G38.3 … P`), et leurs arrêts (`link.ts`) ; `nudge` refuse ce qui ferait toucher. Elle ne sait pas si la fraise tourne : garder le verrou : « J'ai arrêté la fraise » débloque, « Je lance la fraise » bloque tout, à sa demande ; dits à la première personne, car elle ne commande pas la fraise. Pas de bouton STOP, à sa demande : bloquer arrête aussi le réglage en cours. « Trouver les zéros » (`helpers/guide.ts`, `components/Guide`, `Sketch`), à sa demande : un écran guidé, une étape à la fois, avec un dessin. La hauteur à chaque fraise, contre la plaque ; la butée une fois, avec un foret à métal de 6 mm monté à l'envers, qu'il a déjà, ou toute tige de 6 mm ronde, lisse et en métal nu, son choix : ni ses dents, ni la queue de la fraise, la pince bleue cognerait l'anneau. Protecteur desserré pour la hauteur, serré pour la butée. Aucune mesure ni bouton si la position n'est pas sûre (`npm run check`). Au garage, elle passe par le Wi-Fi de la carte, sans internet. FluidNC n'affiche que son accueil : l'application prend cette place, sa page à lui devient `fluidnc.html.gz`. Après un changement dans `src/app/` ou les cotes : `npm run app`, et committer `app/index.html.gz`.
- `scripts/check.mjs` cherche le bois traversé, vis comprises, dans toute la course.

## Scie, `scie/`

En pause depuis le 28 décembre 2026. Ce qui manque est dans `docs/a-faire.md` (page « À faire ») : d'abord les mesures de la scie. Tenir cette liste à jour.

| Chemin | Rôle |
|---|---|
| `src/calc/layout.ts` | **Source des cotes** : bois et boulons, pour une hauteur et deux tailles de rallonge ; `SAW`, `SAW_BOXES` : la scie |
| `src/calc/summary.ts` | Barres, coupes, quincaillerie, poids, flexion ; tableaux des pages (`<!-- barres -->`…) |
| `src/calc/fence.ts` | Guide : rails, chariots, molettes, puis `KIT`, le kit moteur qui s'ajoute plus tard ; la 3D, les plans laser (`cuts`) et les contrôles en sortent. Son chevron est dans `layout.ts` |
| `src/calc/sled.ts` | Traîneau de coupe et son rail, à gauche ; planches et liste de la page Traîneau |
| `src/calc/work.ts`, `src/work.ts` | Page « Simulation » : bois coupés au guide ou au traîneau (`JOBS`), servantes, conseils ; leur dessin |
| `src/calc/rail.ts` | Vraie coupe du rail (VEVOR 2040 en T), cotes du vendeur, inertie. Changer de profilé : reprendre ses cotes |
| `src/calc/panels.ts` | Vis des plateaux : places, trous, passage de la visseuse |
| `src/calc/plates.ts` | Contours des petites planches : tenons, entailles, écrous |
| `src/calc/cables.ts` | Câbles du kit : broches et trajets ; doit suivre le tableau de `docs/guide.md` (`npm run check`) |
| `src/calc/levels.ts`, `src/sim.ts` | Page « Simulation » : monter ou descendre chaque pièce, toutes ses tiges à la fois, et ce que ça donne ; couper un bois |
| `firmware/config.yaml` | FluidNC : X la largeur de coupe (deux moteurs), pour la table de départ ; doit suivre les cotes (`npm run check`) |
| `src/calc/templates.ts` | Gabarits laser de 3 mm pour les deux trous d'un croisement (`PAIR`), en U au bout d'un chevron, en étui fermé au milieu, son choix : plan SVG, et où les poser |
| `src/machine.ts`, `scene.ts`, `main.ts` | Table en 3D et fiches ; vue ; pages. La vue se refait quand un curseur bouge |

- Repère (mm) : x droite, y haut, z vers soi. Origine : la lame, au ras du plateau de la scie.
- Scie de l'utilisateur : GTS 10 J, ancienne version, verte. Plateau et hauteur pris sur la fiche de la version récente, forme estimée : le dire dans les textes tant qu'il n'a pas mesuré.
- Bois : une seule section, les chevrons de pin de 63 × 70 de l'utilisateur, dégauchis à 58 × 64 (`THIN`, `TALL`). Tiges traversantes et inserts, aucune vis à bois dans le châssis ; les plateaux, eux, sont vissés par-dessous. Seul le guide a des moteurs, à sa demande.
- La scie repose sur quatre réglages (`SAW_ROD`), à la demande de l'utilisateur. Une fois réglée, elle est la référence : tout le reste se règle sur elle par des tiges filetées M8 (`LEVEL_ROD`) tournées à la visseuse par-dessous, à sa demande. Tiges filetées aussi dans le châssis (`FRAME_ROD`), au lieu de boulons longs : son choix, moins cher ; écrous et rondelles noyés (`POCKET`), à sa demande. Table de sortie pile au niveau de la scie, à sa demande ; les textes disent jamais plus haute. Les poutres arrivent à fleur des poteaux, sauf là où un bout tomberait contre le côté d'une autre (`SHORT`, 3 mm) : H3 et H4 contre H1, à sa demande. H5 juste sous H3 et H4, derrière les poteaux, et une troisième poutre basse en largeur sous H1, à sa demande. Jamais quatre trous à la même hauteur dans un poteau, à sa demande : H1 se fixe sur H7 et pas sur V6, et n'a qu'une tige sur V5. Panneaux posés contre la scie, vissés par-dessous à travers les traverses (`panels.ts`), à sa demande. Plateaux en contreplaqué de 15 mm (`PANEL`), le plus épais de son magasin ; la table de sortie est une plaque entière de 1600 × 800, à sa demande, élargie vers la droite. Ni glissière ni panneau coulissant, idée abandonnée. Garder l'avertissement avant la première coupe. Pas de rainure dans la table de sortie, mais aucune traverse derrière celles de la scie. Chaque chevron a un repère (`mark`) : V debout, H couché, P sous un plateau, à sa demande, S, R et G pour le reste ; le même dans la 3D, les tableaux et sur les gabarits.
- La carte ne commande jamais la scie (230 V). Le guide traverse toute la table, d'un rail devant la scie à un rail au bout de la table de sortie, à sa demande. Les rails sont fixés sous les panneaux, pas aux poteaux, à sa demande : serrés contre la traverse de devant à droite et contre la « barre du rail » au bout des traverses de sortie, ils suivent le plateau quand on règle son inclinaison. Leur ligne vient du bord du plateau, à sa demande : des cales de 3 mm restent entre les deux, et le chevron est 1 mm en retrait (`SHIM`). Chariots et supports en contreplaqué de 5 mm. Il s'enlève en le levant tout droit, molettes desserrées, à sa demande (`LIFTED`) : rien ne doit l'accrocher. Le guide marche d'abord à la main ; le kit moteur doit pouvoir s'ajouter après, sans rien refaire ; il est caché au départ dans la vue 3D, à sa demande. Les rails s'arrêtent à gauche de la lame : l'interrupteur doit rester libre.
- Traîneau : tout en contreplaqué de 10 mm, à sa demande. Ni couvercle ni joues au-dessus du bois, ni contreforts côté sortie : il les a refusés. Deux petites cales de serrage contre la butée (`PRESS`), à molette, qui montent, descendent et s'enlèvent, à sa demande ; pas de potence au-dessus du bois. À la sortie, une planche rectangulaire ; de son côté, le fond s'arrête aux contreforts. Mais la boîte derrière la butée, où la lame finit sa course, et la butée de fin restent : ne jamais les retirer ni les raccourcir. Un seul rail, à gauche, relié à celui de devant par une équerre au coin, à sa demande. Il passe au-dessus de l'interrupteur, dont la place est estimée : garder l'avertissement. Le guide et le traîneau ne servent jamais ensemble.
- Le protecteur de lame n'est pas dessiné, à sa demande ; les textes disent qu'il reste monté.
- Ne jamais retirer les avertissements de sécurité (scie débranchée, couteau diviseur et protecteur, guide jamais refermé).
- `scripts/check.mjs` cherche ce qui se traverse, écrous compris, sur toute la plage des curseurs (`LIMITS`).

## Laser, `laser/`

| Chemin | Rôle |
|---|---|
| `src/calc/layout.ts` | **Source des cotes** : profilés (`BARS`), rails, module, caisson, courses |
| `src/calc/geometry.ts`, `sheets.ts` | Lignes des courroies ; peignes et jauge à découper, plan SVG |
| `src/calc/bolts.ts`, `cables.ts` | Vis, une par une ; câbles, qui doivent suivre `docs/cablage.md` (`npm run check`) |
| `src/calc/motion.ts`, `src/sim.ts` | Vitesses, travaux d'exemple, trajet ; page « Simulation » |
| `src/calc/forces.ts`, `summary.ts` | Efforts, flexions ; tableaux des pages (`<!-- barres -->`…) |
| `src/machine.ts`, `scene.ts`, `dimensions.ts`, `main.ts` | Machine en 3D et fiches ; vue ; cotes d'encombrement ; pages |
| `firmware/config.yaml` | FluidNC : X la poutre (deux moteurs), Y la tête ; doit suivre `MACHINE` et les courses (`npm run check`) |
| `scripts/collisions.mjs` | Pièces qui se traversent, sur leurs vrais triangles ; un contact voulu s'ajoute à `ALLOWED` |

- Repère (mm) : x droite, y haut, z vers soi. Origine : milieu de la machine, dessus des lames. G-code : X de gauche à droite, Y de l'avant vers le fond.
- Demandes de l'utilisateur : rails de 2 m, bois de 15 mm au plus, diode plutôt que CO₂, 60 W, bien dimensionné, même niveau de détail que les autres. Courroies et rails à billes : proposés, pas encore validés par lui.
- `MODULE` (Laser Tree K60) est estimé sur photo : le dire dans les textes tant qu'il n'a pas mesuré.
- Laser de classe 4. Ne jamais retirer : caisson fermé, deux relais à la suite commandés par le capot, la clé et l'arrêt d'urgence (jamais par la carte), les avertissements de sécurité, ni la règle « ne jamais laisser couper seul ». Aucun fil de 230 V à câbler. Broche V de la prise TTL : 12/24 V, jamais sur le module.
- Rien au milieu du fond, dedans, sous 230 mm de haut : la poutre et son moteur y passent.

## `lib/`

| Entrée | Contenu |
|---|---|
| `#lib/path` | Trajet d'un stylo dans le temps, points fondus. Sans dépendance |
| `#lib/hardware` | Cotes des pièces du commerce (NEMA 17, poulie, écrou, carte et ses prises, `SOCKETS`), bouts de câbles (`motorEnd`, `contactEnd`), tracé des fils (`rounded`, `bundle`). Sans dépendance |
| `#lib/drawing` | SVG, photo en hachures, dessins d'exemple. `scripts/` : `landscape.mjs`, `world.mjs` (demande world-atlas) → `drawings/*.json` (générés) |
| `#lib/three` | Matières, arêtes noires (`inkEdges`), pièces redessinées (poulie, courroie crantée, pilote, feutre, vis), contact (`limitSwitch`), fiches (`wireEnd`, `plugBody`), fil d'un seul tenant (`strand`), `createStudio`, `quality` (ombres et finesse, réduites sur téléphone : sinon Chrome y coupe la 3D), `fuse` (un objet par matière), `createDimensions` (lignes de cote), `threadedRod` et `hexagon` (tiges filetées, écrous à arêtes vives, matière mate `visserie`, à sa demande), `createHighlight` (pièce en orange par « Voir ») |
| `#lib/cad` | Modules tirés de la CAO d'origine (`modules.glb`) ; `#lib/cad/read` : le même, hors navigateur |
| `#lib/ui` | Lecteur, choix du dessin, survol et clic des pièces, nombres, Markdown, `watchTrouble` (erreur affichée sur la vue 3D) ; `base.css`, importé par la feuille de chaque projet |
