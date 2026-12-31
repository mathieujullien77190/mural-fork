# Table d'affleureuse

Table à deux réglages motorisés, la hauteur de fraise et la butée. À l'étude, rien n'est acheté ni essayé. Les chemins partent de ce dossier. L'établi montre ce modèle (`#affleureuse/machine`, `#affleureuse/sizes`) : après un changement, `npm run check:etabli`. « À sa demande », « son choix » : décidé par l'utilisateur, ne pas revenir dessus sans lui.

## Fichiers

| Chemin | Rôle |
|---|---|
| `src/calc/layout.ts` | **Source des cotes** : affleureuse, pièces du commerce, courses |
| `src/calc/plates.ts` | **Source des planches** : contours et trous ; la 3D, les plans de découpe et les contrôles en sortent |
| `src/calc/bolts.ts` | Vis, une par une |
| `src/calc/cut.ts` | Parties (`GROUPS`), noms gravés et planches au format du projet CNC |
| `src/calc/sheets.ts` | Plans de découpe (page Planches) |
| `src/calc/rack.ts` | Râtelier : les 12 fraises de l'utilisateur (coffret Tivoly), cotes du dos du coffret, queue estimée |
| `src/calc/cables.ts` | Câbles : broches, fiches et trajets ; doit suivre `docs/cablage.md` (`npm run check`) |
| `src/calc/mains.ts` | 230 V : arrêt d'urgence, multiprise, câbles et leur longueur ; doit suivre `docs/cablage.md` |
| `src/calc/setup.ts`, `forces.ts`, `summary.ts` | Du travail voulu aux deux positions et à la commande ; efforts ; tableaux |
| `src/calc/moves.ts`, `sim.ts` | Page « Simulation » : mouvements et positions interdites |
| `src/calc/buys.ts` | Fiche d'une pièce, à sa demande : un lien vers sa ligne d'achat, et la pièce en orange, dans l'onglet Vue 3D seulement, jamais en Simulation. Une nouvelle pièce ou ligne d'achat y prend sa règle (`npm run check`) |
| `src/router.ts`, `src/mains.ts` | Affleureuse d'après ses photos ; pièces du 230 V et pieds, en 3D |
| `src/zero.ts` | Plaque de zéro sous le protecteur ; pinces, rangées ou en place ; leurs deux fils, de la carte jusqu'au bout |
| `src/stage.ts` | Mise à zéro de la Simulation : ce que la machine montre à chaque étape |
| `src/dimensions.ts` | Bouton « Dimensions » : cotes d'encombrement, mesurées sur le modèle ; dessin par `createDimensions` de `#lib/three` |
| `src/machine.ts`, `scene.ts`, `main.ts` | Machine en 3D et fiches ; vue ; pages |
| `src/app/`, `app/` | Application du téléphone (voir plus bas) |
| `src/board.ts`, `src/phone.ts` | Carte simulée, et l'application posée sur le téléphone en 3D |
| `firmware/config.yaml` | FluidNC : X la butée (deux moteurs), Z la hauteur ; doit suivre les cotes (`npm run check`) |
| `scripts/export-cnc.mjs` | Écrit le fichier pour le projet CNC |
| `scripts/check.mjs` | Cotes, vis, câbles, textes, et bois traversé, vis comprises, dans toute la course |
| `scripts/check-app.mjs`, `check-zeros.mjs` | L'application ; toute la chaîne des zéros, de l'application à la 3D : les deux guides en entier, les boutons, les arrêts |
| `scripts/check-phone.mjs` | La vue 3D allégée du téléphone : nombre d'objets, triangles et mémoire, avec une limite. Trop lourde, le téléphone coupe la 3D |

## Sécurité : ne jamais retirer

- La carte ne commande jamais l'affleureuse (230 V). Arrêt d'urgence du commerce, devant à droite, à sa demande : un seul câble au mur, puis l'arrêt, puis la multiprise (affleureuse et chargeurs). Que des fiches, aucun fil de 230 V à câbler (`src/calc/mains.ts`). Le 230 V garde sa gaine.
- Tous les avertissements de sécurité, dont : fraises de plus de 25 mm interdites par la plaque (`maxBit`) ; anneau bien serré ; verrou de l'application ; test au multimètre avant de brancher le fil rouge des contacts sur 5 V ; jamais de 5 V sur la prise I2C (`SCL`, `gpio.4`), et `SDA` vide.
- La notice interdit l'usage « dans un support » : l'encadré qui le disait a été retiré à sa demande, il garde cette affleureuse en connaissance de cause ; une ligne le rappelle dans `docs/a-faire.md`.
- Ordre pour changer de fraise : la butée recule (`FENCE.clear`), puis la fraise monte ; sinon elle touche le protecteur.

## Textes

- Encadrés rouges (`>`) : seulement pour un vrai danger, à sa demande.
- Ce qui reste à mesurer, décider ou essayer va dans `docs/a-faire.md` (page « À faire ») : tenir cette liste à jour.
- Page Achats : une seule liste, à sa demande, numérotée, sans les outils ; le tableau des vis est au bout de la page Montage. Il dit ce qu'il a déjà et on l'enlève. Prix seulement pour les produits en lien, à sa demande.

## Bois et assemblage

- Repère (mm) : x droite, y haut, z vers soi. Origine : axe de la fraise, au ras du plateau. Planches écrites à hauteur 0 et butée 0.
- Contreplaqué de 10 mm partout (`PLY` dans `layout.ts`), son choix. Rien ne dépasse 390 × 310 mm : la zone de sa machine, 400 × 320, moins 5 mm de chaque côté (`SHEET` dans `sheets.ts`).
- Les grandes planches sont en deux couches collées et goujonnées, en morceaux aux joints décalés (`doubled` dans `plates.ts`), deux dehors et trois dedans quand c'est possible. Plateau sans goujon, son choix ; dessus en 5 morceaux, dont une plaque de 390 × 310 autour de la fraise.
- Plans de découpe, à sa demande : planches de 800 × 600 (`BOARD`), coupées à la scie en quatre morceaux qui entrent dans sa machine, pièces groupées par partie (`GROUPS`). Nom de chaque pièce écrit dessus, le même que celui que grave le projet CNC (`nameOf`).
- Fichier pour son projet CNC, à sa demande : `npm run export-cnc:affleureuse -- <épaisseur>` écrit `../cnc/models/affleureuse.model.json`, le bois seul, sans quincaillerie. L'épaisseur mesurée remplace `PLY` pour l'export seulement, de 9,5 à 10,3 ; aucune cote de bois ne doit supposer 10 : `node affleureuse/scripts/check.mjs 9.7` (les vis et la prise USB-C y restent en échec, c'est connu). Ne rien d'autre toucher dans `cnc`.
- Vis : jamais dans le bois, toutes serrées, une rondelle sous chaque écrou, à sa demande (`npm run check`).
- Réglages à la main : tous en M6, la même molette partout, tête à six pans coulissant dans une rainure de la couche de derrière (`GROOVE`), sans vis spéciale, et le bout qui dépasse le moins possible, à sa demande.
- Les pièces achetées sont dessinées aux cotes et à l'aspect de leur fiche. Changer de produit : reprendre les siens.
- Rien ne dépasse du plateau, ni derrière ni devant (arrêt d'urgence en retrait), à sa demande. Seul l'enrouleur rond de la rallonge (`REEL`) dépasse derrière, collé sans percer le dos, à sa demande.
- Quatre pieds réglables (`FEET`), leurs cales 1 cm plus haut que le bas du cadre et encastrées dans sa couche de dedans, à sa demande ; `BENCH` est l'établi, `TABLE.floor` le bas du caisson. Pas d'établi dessiné : il veut regarder par-dessous.
- Clés de la pince pendues dans le caisson, contre le côté gauche, pas devant ni dehors, sur deux tourillons de 6 mm (`HANGERS`), à sa demande ; cotes lues sur sa photo.

## Affleureuse, collier, hauteur

- Grandes joues (`cheek` dans `plates.ts`), à son idée : une planche de chaque côté, à la fois joue du module et paroi de la niche, du plateau et des rails jusqu'au dos. Il craignait que le module, collé par le haut seulement, bouge. Ne pas les recouper en deux. `NICHE.left` et `NICHE.wall` donnent leur place ; le fond de la niche est en deux morceaux autour de celle de droite, avec des tenons en haut et en bas seulement ; la tablette des câbles n'entre que dans le fond. Ni l'un ni l'autre dans les joues, à sa demande : trop d'emboîtements en même temps rendent le montage pénible. Rigidité pas calculée ni essayée.
- `ROUTER` : corps de 65,3 mm (205 mm de tour) sur 82 mm de haut, mesurés par l'utilisateur ; bout de la pince, partie noire et moyeu (`collet`, `keys`, `hub`) lus sur deux photos, à 3 mm près ; tête et longueurs (`body`, `green`, `length`, `straight`) calculées sur sa photo le long d'une règle, à 3 à 5 mm près ; le reste estimé sur ses photos ou tiré de la notice. Le dire dans les textes tant qu'il n'a pas mesuré.
- Collier en quatre couches ; trou de 66 et fente de 5 (`COLLAR_HOLE`), l'écart est rattrapé au serrage, à sa demande. Les deux équerres traversent les quatre couches et les alignent, sans tourillon, à sa demande.
- Trous des vis des rails à 3,2 mm, sans jeu en plus, à sa demande : ce sont eux qui gardent les rails droits. Il garde les rails Garosa, livrés en dernier, et coupe le bois sans les attendre, en connaissant le risque : seul le pas de 25 mm compte, une erreur sur la distance au bout décale le rail entier.
- Anneau (`INSERT`) : en force, sans vis, à sa demande.
- Course de la hauteur plus longue que le besoin (−30 à 65), à sa demande : fraise sortie de 20 à 60 mm (`STICKS`). Anneau en place, jamais au-dessus de `LIFT.ring`.

## Butée

- Va jusqu'à −20, à sa demande. Son devant est le plus lisse possible, à sa demande : cinq goujons en haut, aucun en bas, et les tenons dans la couche de derrière seulement.
- Protecteur : descend jusqu'à la table et s'enlève par le haut, à sa demande ; tablette de 60 mm de profondeur, à sa demande (`GUARD_DEEP`) ; la règle de `moves.ts` en dépend.
- Deux petites cales de côté aux bouts, un seul axe chacune, qui descendent jusqu'à la table (`PRESSER`, `BLOCKS`) et s'enlèvent par le haut, fente ouverte, à sa demande.
- Le dessus du cadre du téléphone est au ras du haut de la butée, à sa demande (`FENCE_TOP`).
- Blocage (`LOCK`), à son idée : deux vis dans la semelle qui poussent sur le plateau, tenues par des écrous à griffes ; desserrées, elles ne touchent rien, pour ne pas freiner les moteurs. Jamais sur les côtés.
- Un contact sous chaque molette (`LOCK_SWITCH`), à son idée, les deux en parallèle, dit à l'application que la butée est bloquée (`held`), et elle ne bouge plus. Prise I2C, `SCL` et `G`, lue comme `macro0_pin` à macro vide (lettre `0` dans `Pn:`).
- Fils du blocage (`LOCK_LANE`) : deux connecteurs à levier (Wago) collés contre le dos de la butée, presque en face du trou, sans jamais couvrir la rainure du protecteur ; puis deux fils seulement jusqu'à la carte, à travers les équerres et le carter, sans tube pour l'instant, tout droit jusqu'au trou du plateau, où ils coulissent, le mou pendu dans la niche (`lockDrop`), à sa demande.

## Zéros

- Plaque collée sous le protecteur, à son idée (`ZERO`, `GAUGE`) : jamais pliée, contre la butée et de toute la largeur de la tablette (150 mm, comme la plaque vendue), coins carrés, à sa demande. Tenue par la colle, avec une seule vis M3 × 30 de la boîte, vissée dans le métal par le dessus, au milieu, loin des molettes, dont le haut sert de prise à la pince noire. Garder le contrôle avant chaque séance, elle est au-dessus de la fraise. Protecteur baissé, son dessous est pile à 0.
- Fil noir : il pend sous la table et ressort par un petit trou du plateau (`GROUND`) ; on le tire pour pincer la vis de la plaque, puis il redescend, rien à enrouler, à sa demande.
- Pince bleue rangée sur une languette sous le plateau, près de la fraise (`REST`), à sa demande ; son fil monte contre le fond avec le noir, puis suit le dessous du plateau (`RUNS.blue`, `RUNS.top`), à sa demande.
- La hauteur se refait à chaque fraise, contre la plaque. La butée une fois, avec un foret à métal de 6 mm monté à l'envers, qu'il a déjà, ou toute tige de 6 mm ronde, lisse et en métal nu, son choix : ni les dents de la fraise, ni sa queue, la pince bleue cognerait l'anneau.
- Protecteur desserré pour la hauteur, serré pour la butée. Aucune mesure ni bouton si la position n'est pas sûre (`npm run check`).

## Câbles

- Niche (`NICHE`) : carte et multiprise rentrées dans le dos du caisson, la grande joue de droite entre les deux, câbles derrière le module, à sa demande. Couvercle aux coins ronds, en force, sans vis, avec un trou pour le tirer, à sa demande.
- Fils de 20 V et moins sans gaine, d'un seul tenant, sans se croiser ni tourner serré, à sa demande : contrôlé par `npm run check`. Fil rouge des contacts dessiné jusqu'à sa broche 5 V, à sa demande.
- Tous les câbles sont dessinés à la longueur vendue ou presque, à sa demande (`SOLD`) ; celui de l'affleureuse fait 1,80 m, mesuré par lui (`CORD.length`), le surplus roulé devant la niche, à droite de la grande joue (`SPOOL`).
- Câbles de la carte (`RACK` dans `cables.ts`, `COIL` dans `plates.ts`) : ils entrent tous au même endroit, montent contre le mur de la niche, jamais devant la carte. Le surplus s'enroule sur une tablette au-dessus d'elle, d'un mur à l'autre, sans serflex, à sa demande ; elle est ouverte devant, avec sept encoches, une par câble, larges mais avec assez de bois entre elles, à sa demande.
- Petits U de 3 mm (`CLIP`, `RUNS`, `HELD` dans `plates.ts`), une seule taille pour tous les câbles, qu'il coupe à part, hors des plans de découpe, à sa demande : ils tiennent les câbles contre les parois, un juste avant et un juste après chaque angle. Aucun au-dessus de la niche : il ne pourrait pas les coller ; les deux câbles de droite y sont posés, puis rejoignent la descente commune au fond, à gauche de la niche.
- Crochets en bois (`hooks` dans `plates.ts`), à sa demande : ouverts, pour le 230 V seulement, aucun fermé. Les câbles de la hauteur passent dans le dos du module (`LIFT_WIRES`) ; ceux de son contact traversent d'abord le montant du rail gauche, sous leur support (`LIFT_LEAD`), à sa demande.
- Câble 20 V par la grande joue de droite, à sa demande, le surplus roulé derrière.
- Serflex : chacun passe par ses trous, à sa demande : deux au mur, deux pour le câble 20 V roulé (`POWER_TIES`), deux pour celui de l'affleureuse. Trous de 5 mm pour d'autres éventuels, à sa demande : six dans le fond, quatre dans le mur de part et d'autre des câbles.
- Téléphone : prise USB-C encastrée dans le plateau, en face de lui (`PHONE_HOLE`), et câble court, à sa demande.

## Application du téléphone

Une page web donnée par la carte, en React et TypeScript, à sa demande ; pas d'application Android. Au garage, elle passe par le Wi-Fi de la carte, sans internet.

- `src/app/components/` : un dossier par composant. `src/app/helpers/` : `state.ts` (messages de FluidNC, mesures), `link.ts` (lignes envoyées à la carte), `door.ts` (par où elle parle : Wi-Fi, ou page qui la contient), `controller.ts` (état et boutons, sans dessin), `guide.ts` (guide des zéros).
- `app/build.mjs` : fait `index.html.gz`, le fichier pour la carte, où Preact remplace React faute de place (192 Ko, dont 110 pour FluidNC). `app/fake-board.mjs` : la carte simulée, par le Wi-Fi.
- Après un changement dans `src/app/` ou les cotes : `npm run app`, et committer `app/index.html.gz`.
- **Une seule application**, à sa demande : jamais de copie ni de version à part pour la Simulation. `board.ts` reçoit et répond les mêmes lignes que FluidNC et fait bouger la 3D ; `phone.ts` met la vraie page dans une iframe, posée en 3D sur l'écran du téléphone, vue par un trou dans l'image (`holes` de `createStudio`), et lui passe les clics de la vue 3D. N'ouvrir aucune page à côté.
- FluidNC n'affiche que son accueil : l'application prend cette place, sa page à lui devient `fluidnc.html.gz`.

### Écran

- Une seule vue, sans 3D, à sa demande : deux mesures, et des boutons pour monter, descendre, avancer, reculer, sans flèches, un pas pour chacune des deux (0,1 ou 1 mm ; 10 mm aussi, mais pour la butée seulement). Écran noir dans l'onglet Vue 3D, à sa demande.
- À sa demande : ni « Pas », ni « au-dessus de la table », ni « de l'axe de la fraise » ; garder « sous la table ». Ni diamètre ni bord de la fraise : la sortie, et la distance au centre. `clash` compte toujours la plus grosse fraise permise.
- Pas de « Ici = 0 » ni de bouton qui va à 0, à sa demande : les zéros se font par « Trouver les zéros » (`helpers/guide.ts`, `components/Guide`, `Sketch`), ouvert par un bouton de l'écran principal : un écran guidé, une étape à la fois, avec un dessin.
- Il choisit une sortie max et une rentrée min, comptées à la pointe (`limits`), et deux boutons en deux appuis, « Changer la fraise » (butée reculée, puis tout en haut) et « Ranger » (tout en bas), à sa demande (`trip`).
- Pas de bouton « Bloquer » : il reste dans la Simulation, où il tourne les molettes.

### Ce qu'elle a le droit de faire

- Elle n'envoie que `?`, un petit déplacement `$J=` d'un axe vers un point fixe, les deux recherches fixes de `guide.ts` (`RISE` et `ADVANCE`, `G38.3 … P`), et leurs arrêts (`link.ts`) ; `nudge` refuse ce qui ferait toucher.
- Elle ne sait pas si la fraise tourne : garder le verrou. « J'ai arrêté la fraise » débloque, « Je lance la fraise » bloque tout, à sa demande ; dits à la première personne, car elle ne commande pas la fraise. Pas de bouton STOP, à sa demande : bloquer arrête aussi le réglage en cours.

## Page Simulation

- Un bouton par mouvement, et par réglage à la main (protecteur, cales de côté, pieds), sans barre d'avancement, à sa demande. L'application commande la machine ; la colonne ne garde que les gestes à la main et des raccourcis.
- Pendant « Trouver les zéros », la machine fait les gestes demandés (`stageOf`, `machine.show`), à sa demande.
- La vue ne bouge jamais seule et rien ne se cache, à sa demande.
