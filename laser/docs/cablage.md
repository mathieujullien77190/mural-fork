# Câblage

> **La broche `V` de la prise TTL sort du 12/24 V.** Le signal du laser prend **`S` et `G`, jamais `V`** : elle grillerait l'entrée du module.

> **Aucun fil de 230 V à brancher ici.** Deux blocs fermés, chacun avec sa prise, sur une multiprise à interrupteur **avec terre**. Relie aussi le cadre et les tôles à la terre : si tu ne sais pas le faire, demande à un électricien.

> **Tout se branche courant coupé.** Débrancher un moteur sous tension peut griller son pilote.

## Ce qui va où

| Depuis | Vers | Rôle |
|---|---|---|
| Moteur de la poutre, avant | **X-Motor** | Les deux tournent ensemble |
| Moteur de la poutre, arrière | **Z-Motor** | Monté en miroir |
| Moteur de la tête | **Y1** | |
| Contact de la poutre, avant | fin de course X (`gpio.36`) | Zéro du côté avant |
| Contact de la poutre, arrière | fin de course Z (`gpio.34`) | Zéro du côté arrière |
| Contact de la tête | fin de course Y (`gpio.35`) | Zéro de la tête |
| Laser, signal | **TTL**, broches `S` (`gpio.32`) et `G` | Dose la puissance |
| Laser, 24 V | sortie des **relais** | Courant du laser |
| Contact du capot, droite | bobines des **relais** | Coupe le laser |
| Contact du capot, gauche | bobines des **relais** | Coupe le laser |
| Arrêt d’urgence | bobines des **relais** | Coupe le laser |
| Clé | bobines des **relais** | Coupe le laser |
| Contact de pause du capot | **Probe**, broches `S` (`gpio.22`) et `G` | Met la machine en pause |
| Bloc 24 V du laser | entrée des **relais**, par un fusible de 15 A | |
| Bloc 24 V des moteurs | **POWER** 12-24V | Carte et moteurs |
| Tuyau d’air | **pompe** | Souffle sur la coupe |

## La ligne de sécurité

Tout est **à la suite**, sur le bloc du laser :

1. **Le gros fil :** `+24 V` → fusible 15 A → contact du relais 1 (`30` puis `87`) → contact du relais 2 (`30` puis `87`) → `VCC` du module. Le `–` du bloc va droit au `GND` du module.
2. **Le petit fil :** `+24 V` → fusible 1 A → arrêt d'urgence → clé → contact du capot droit → contact du capot gauche → borne `86` des **deux** relais. Les bornes `85` vont au `–`.

- Capot fermé, les contacts sont appuyés, donc **fermés** : prends `C` et `NO`. Un fil coupé éteint le laser, jamais l'inverse.
- Relais **avec diode intégrée** : sans elle, l'étincelle use les contacts du capot. Respecte alors le sens de `85` et `86`.
- Les relais ne coupent **pas** les moteurs. L'arrêt d'urgence éteint le laser ; la machine peut finir son geste.
- L'aspiration et la pompe restent hors de cette ligne : elles doivent continuer capot ouvert.

## Le module

La prise du K60 a trois broches, `VCC`, `GND` et `PWM`. **Lis leur ordre sur le module**, pas sur une photo. Je n'ai trouvé ni la tension attendue sur `PWM`, ni la notice complète : la carte sort du 3,3 V ou du 5 V selon la prise, à vérifier avant de relier.

Le `G` de la carte et le `GND` du module doivent se toucher, sinon le signal ne passe pas : c'est le fil `G` de la prise TTL qui le fait.

> **Au démarrage, le signal peut sursauter** et allumer le laser un instant. Tourne donc la clé **en dernier**, carte déjà en route et capot fermé.

## Trajet

- Les câbles partent de la boîte, montent au fond à droite, passent dans la grande chaîne, puis dans la petite.
- Fil du laser d'un côté de la chaîne, signal et contacts de l'autre : sinon les contacts se déclenchent tout seuls.
- Dans les chaînes, du câble **souple, prévu pour bouger**. Attache-le aux deux bouts, jamais au milieu.
