# Découpeuse laser

Machine fermée, diode de 60 W, pour des plaques de 1600 × 800. À l'étude, rien n'est acheté ni essayé. Les chemins partent de ce dossier.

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

## Règles

- Repère (mm) : x droite, y haut, z vers soi. Origine : milieu de la machine, dessus des lames. G-code : X de gauche à droite, Y de l'avant vers le fond.
- Demandes de l'utilisateur : rails de 2 m, bois de 15 mm au plus, diode plutôt que CO₂, 60 W, bien dimensionné, même niveau de détail que les autres. Courroies et rails à billes : proposés, pas encore validés par lui.
- `MODULE` (Laser Tree K60) est estimé sur photo : le dire dans les textes tant qu'il n'a pas mesuré.
- Laser de classe 4. Ne jamais retirer : caisson fermé, deux relais à la suite commandés par le capot, la clé et l'arrêt d'urgence (jamais par la carte), les avertissements de sécurité, ni la règle « ne jamais laisser couper seul ». Aucun fil de 230 V à câbler. Broche V de la prise TTL : 12/24 V, jamais sur le module.
- Rien au milieu du fond, dedans, sous 230 mm de haut : la poutre et son moteur y passent.
