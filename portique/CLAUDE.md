# V2, portique

Montant qui roule entre deux rails. À l'étude, rien n'est acheté ni essayé. Les chemins partent de ce dossier.

| Chemin | Rôle |
|---|---|
| `src/calc/layout.ts` | **Source des cotes** : implantation pour un mur donné, coupes, courroies. Le reste en découle |
| `src/calc/motion.ts` | Réglages de la machine, trajet et durée |
| `src/calc/forces.ts`, `gcode.ts`, `summary.ts` | Efforts et flexion ; fichier pour FluidNC ; tableau des mesures |
| `src/calc/relief.ts` | Mur d'essai bosselé (3 mm), plat sous les rails ; le feutre et le trait le suivent dans la vue 3D |
| `src/calc/screws.ts`, `colors.ts` | Vis et chevilles (tableau de la page Achats) ; feutre de chaque trait |
| `src/calc/buys.ts` | Fiche d'une pièce, à sa demande : un lien vers sa ligne d'achat, et la pièce en orange, dans l'onglet Vue 3D seulement, jamais en Simulation. Une nouvelle pièce ou ligne d'achat y prend sa règle (`npm run check`) |
| `src/machine.ts`, `scene.ts`, `sim.ts` | Machine en 3D et fiches des pièces ; mur, caméra, trait ; page « Simulation » |
| `firmware/config.yaml` | Réglages FluidNC, affichés dans la page « Logiciel » ; doivent suivre `MACHINE` et les cotes (`npm run check`) |

## Règles

- Repère du mur (mm) : x droite, y vers le bas depuis le plafond, z vers soi (0 = le mur).
- L'avertissement du servo (prise TTL, 12/24 V) vaut aussi ici. Signal du servo sur TTL `S` (`gpio.32`), comme la V1, 5 V et masse sur la prise Probe.
- Cadre fermé : deux côtés (`cotes`, `SIDE` dans `layout.ts`) vissés aux bouts taraudés des rails, percés ensemble, jamais vissés au mur. Ils restent hors de la course des chariots.
- Bois : pas d'empilement profond (plus de 4 couches). Ce qui s'éloigne du mur se fait en plaques debout, perpendiculaires, crantées dans les plaques à plat (`upright3` dans `machine.ts`).
- Un seul feutre (`HOLDER` dans `layout.ts`), changé à la main : le G-code s'arrête (`M0`) à chaque couleur. `travel` : course du milieu du chariot ; `area` : zone que le feutre atteint.
- Les pièces achetées sont dessinées aux cotes de leur fiche (`docs/achats.md`) : plaque percée du kit de roues, excentriques, contacts, anneaux, ressorts, pignon et crémaillère en laiton (`gear.ts`). Changer de produit : reprendre ses cotes.
- Goujons (`dowel` dans `machine.ts`) dans les piles qui doivent tomber juste : plaques des rails et cale du moteur, berceau du servo, bague. Lamelle de 3,4 mm, trou de 3 × 3 mm, au ras.
- `scripts/collisions.mjs` construit la vraie machine 3D et cherche les pièces qui se traversent. Un nouveau contact voulu s'ajoute à `ALLOWED`. Les câbles (`sheath` dans `machine.ts`) ne touchent ni pièce ni autre câble ; leurs prises (`SOCKETS` dans `#lib/hardware`) suivent `docs/cablage.md`.
