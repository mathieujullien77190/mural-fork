/** De la pièce cliquée aux lignes de la page « Achats » : chaque nom est le début d'une ligne de `shopping.ts` (`npm run check`). */
import type { Buy } from './shopping.ts'

const [bar, strip, ply, mdf, rib] = ['Chevrons', 'Lambourdes', 'Contreplaqué 15 mm', 'MDF 15 mm', 'Tasseaux MDF']
const screw = (size: string) => `Vis à bois ${size}`
/** Première règle qui convient : pièce, puis clé ou nom du morceau. */
const RULES: [part: RegExp, unit: RegExp, buys: string[]][] = [
  [/^plateaux$/, /^Plateau/, [ply, screw('5 × 50')]],
  [/^bandes$/, /./, [ply, screw('4 × 25')]],
  [/^traverses$/, /lambourde/, [strip, screw('5 × 100')]],
  [/^(traverses|poteaux|poutres|cales)$/, /./, [bar]],
  [/^niveau$/, /./, ['Vis M8', 'Écrous M8', 'Écrous frein', 'Rondelles M8', 'Inserts']],
  [/^appui$/, /^A1/, [bar]],
  [/^appui$/, /^Guide/, [mdf]],
  [/^appui$/, /^Patin, (languette|butée|cale|griffe)/, [rib]],
  [/^appui$/, /^Planche|^Vis à bois 4/, [ply, screw('4 × 40')]],
  [/^appui$/, /^Rail/, [strip, screw('5 × 100')]],
  [/^appui$/, /^Butée/, [strip, screw('5 × 60')]],
  [/^appui$/, /^Rehausseur, barre/, [bar, screw('5 × 60')]],
  [/^appui$/, /^Rehausseur, joue/, [strip, screw('5 × 60')]],
  [/^rallonge$/, /^Butée/, [bar, screw('4 × 40')]],
  [/^rallonge$/, /^(Languette|Pont)/, [ply, screw('4 × 40')]],
  [/^appui-rangé$/, /./, [bar]],
  [/^poutres$/, /^A3|support/, [bar, screw('5 × 50')]],
  [/^boulons$/, /^Rangement/, ['Vis M8', 'Écrous M8', 'Rondelles M8']],
  [/^boulons$/, /./, ['Boulons', 'Écrous M8', 'Rondelles M8']],
  [/^pieds$/, /./, ['Pieds réglables', 'Rondelles larges']],
  [/^fond$/, /./, [mdf, screw('4 × 40')]],
  [/^étagère$/, /^Étagère/, [mdf, screw('4 × 40'), screw('4 × 60')]],
  [/^étagère$/, /./, [mdf]],
  [/^plaque$/, /./, [mdf, screw('4 × 40')]],
  [/^prises$/, /^Prise simple/, ['Prises simples en saillie']],
  [/^extincteur$/, /./, ['Extincteur']],
  [/^prises$/, /^Interrupteur/, ['Interrupteur général']],
  [/^multiprises$/, /^(Prise auto|Câble de la prise auto)/, ['Rallonge de 3 m']],
  [/^multiprises$/, /^(Multiprise|Cordon)/, ['Multiprises']],
  [/^technique$/, /^Câble/, ['Câble 3G2,5']],
  [/^technique$/, /^Boîte/, ['Boîte de dérivation']],
  [/^prises$/, /^Planchette/, [mdf, screw('4 × 40')]],
  [/^technique$/, /^Attaches/, ['Attaches-câbles']],
  [/^technique$/, /^Groupe/, ['Groupe de 4 prises']],
  [/^lampes$/, /./, ['Lampes', 'Rallonge USB']],
  [/^coulisses$/, /^(Glissière|Butée) de la raboteuse|^Patin/, [strip, screw('5 × 100')]],
  [/^coulisses$/, /./, [bar]],
  [/^butée$/, /^Renfort de derrière/, [strip, screw('5 × 100'), screw('4 × 40')]],
  [/^butée$/, /^Appui/, [strip, screw('5 × 60')]],
  [/^butée$/, /lambourde/, [strip]],
  [/^butée$/, /./, [mdf]],
  [/^tiroirs$/, /^Coulisse/, ['Coulisses']],
  [/^tiroirs$/, /renfort/, [rib]],
  [/^tiroirs$/, /joue|façade/, [ply, screw('4 × 40')]],
  [/^tiroirs$/, /./, [mdf, screw('4 × 40')]],
  [/^séparateur$/, /^Bac/, ['Bac Euronorm 60 L']],
  [/^séparateur$/, /^(Arrivée|Départ)/, ['Coudes PVC', 'Tube PVC']],
  [/^séparateur$/, /(plaque|traverse) de devant/, [ply, screw('4 × 40')]],
  [/^séparateur$/, /./, [mdf, screw('4 × 40')]],
  [/^aspirateur$/, /./, ['Aspirateur']],
  [/^tuyaux$/, /^Flexible/, ['Aspirateur']],
  [/^tuyaux$/, /^Réduction/, ['Réduction', 'Colliers']],
  [/^tuyaux$/, /^Traverse/, [strip, screw('5 × 100')]],
  [/^tuyaux$/, /^Embout de/, ['Embouts de tuyau']],
  [/^tuyaux$/, /^Manchon/, ['Tube PVC']],
  [/^tuyaux$/, /^Planchette/, [ply, screw('4 × 40')]],
  [/^tuyaux$/, /^Planche.*dos de la poutre/, [ply, screw('5 × 50')]],
  [/^tuyaux$/, /^Planche/, [ply, screw('4 × 40')]],
  [/^tuyaux$/, /^(Tuyau|Arrivée)/, ['Tuyau souple', 'Embouts de tuyau', 'Colliers']],
  [/^vis$/, /du cadre/, [screw('5 × 60'), screw('5 × 100')]],
  [/^vis$/, /tiennent la machine|appuis de côté/, [screw('5 × 60')]],
  [/^vis$/, /planche des tuyaux, contre/, [screw('5 × 50')]],
  [/^vis$/, /planche des tuyaux, (derrière|deuxième)/, [screw('4 × 40')]],
  [/^vis$/, /./, [screw('5 × 100')]],
  [/^(scie|raboteuse)$/, /^Caisson/, [strip, screw('5 × 60'), screw('5 × 100')]],
  [/^affleureuse$/, /^Traverse sous les pieds/, [strip, screw('5 × 60')]],
  [/^range-châssis$/, /./, [bar]],
  [/^range-casiers$/, /cale du pied/, [bar, screw('5 × 60')]],
  [/^range-casiers$/, /guide derrière les panneaux/, [mdf, screw('4 × 25')]],
  [/^range-casiers$/, /tasseau/, [rib, screw('4 × 25')]],
  [/^range-casiers$/, /de la séparation/, [strip, screw('5 × 100'), screw('5 × 60')]],
  [/^range-casiers$/, /support/, [strip, screw('5 × 100')]],
  [/^range-casiers$/, /lisse/, [strip, screw('5 × 60')]],
  [/^range-casiers$/, /taquet/, [strip]],
  [/^range-casiers$/, /./, [mdf, screw('4 × 40')]],
  [/^range-boulons$/, /./, ['Boulons', 'Écrous M8', 'Rondelles M8']],
  [/^range-pieds$/, /./, ['Pieds réglables', 'Rondelles larges']],
  [/^range-mur$/, /./, ['Fixations au mur']],
  [/^râtelier$/, /chevron/, [bar, 'Fixations au mur']],
  [/^râtelier$/, /./, [mdf, screw('4 × 40')]],
  [/^affleureuse$/, /^Planche de devant/, [ply]],
]
/** Ses machines, ses outils, ses bacs, et tout ce qui sort de son contreplaqué de 3 mm : hors de la liste, à sa demande. */
const OWNED = /^(scie|raboteuse|perceuse|laser|cnc|outils|bacs|équerre|boîtes|casiers|gabarits|ping-pong|échelle)$/
export const isOwned = (part: string): boolean => OWNED.test(part)
/** Le bois posé dans le range-bois : décoratif, compté nulle part, à la demande de l'utilisateur. */
export const isExample = (part: string): boolean => part === 'range-bois'
export const buyNames = (part: string, label: string): string[] => RULES.find(([p, u]) => p.test(part) && u.test(label))?.[2] ?? []
/** Lignes de la liste pour des morceaux d'une pièce, sans doublon, dans l'ordre de la liste. */
export const buysOf = (list: Buy[], part: string, labels: string[]): Buy[] => {
  const names = new Set(labels.flatMap((label) => buyNames(part, label)))
  return list.filter((b) => [...names].some((n) => b.name.startsWith(n)))
}
/** Adresse d’une ligne dans la page « Achats », sans son dièse. */
export const buyLink = (b: Buy): string => `achats/${encodeURIComponent(b.name)}`
