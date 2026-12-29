/** De la pièce cliquée aux lignes de la page « Achats » : chaque nom est le début d'une ligne de `shopping.ts` (`npm run check`). */
import type { Buy } from './shopping.ts'

const [bar, strip, ply, mdf, rib, thin] = ['Chevrons', 'Lambourdes', 'Contreplaqué 15 mm', 'MDF 15 mm', 'Tasseaux MDF', 'Contreplaqué 3 mm']
const screw = (size: string) => `Vis à bois ${size}`
/** Première règle qui convient : pièce, puis clé ou nom du morceau. */
const RULES: [part: RegExp, unit: RegExp, buys: string[]][] = [
  [/^plateaux$/, /^Plateau/, [ply, screw('5 × 50')]],
  [/^traverses$/, /lambourde/, [strip, screw('5 × 100')]],
  [/^(traverses|poteaux|poutres|cales)$/, /./, [bar]],
  [/^niveau$/, /./, ['Barres filetées', 'Écrous M8', 'Écrous frein', 'Rondelles M8', 'Inserts']],
  [/^boulons$/, /./, ['Boulons', 'Écrous M8', 'Rondelles M8']],
  [/^pieds$/, /./, ['Pieds réglables', 'Rondelles larges']],
  [/^fond$/, /./, [mdf, screw('4 × 40')]],
  [/^étagère$/, /^Étagère/, [mdf, screw('4 × 40'), screw('4 × 60')]],
  [/^étagère$/, /./, [mdf]],
  [/^plaque$/, /./, [mdf, screw('4 × 40')]],
  [/^prises$/, /^Prise simple/, ['Prises simples', 'Boîtes d’encastrement']],
  [/^prises$/, /^Interrupteur/, ['Interrupteur général', 'Boîtes d’encastrement']],
  [/^boîtes$/, /^(Boîte|Support)/, [thin]],
  [/^casiers$/, /./, [thin]],
  [/^gabarits$/, /./, [thin]],
  [/^multiprises$/, /^(Multiprise|Cordon)/, ['Multiprises']],
  [/^technique$/, /^Câble/, ['Câble 3G2,5']],
  [/^technique$/, /^Serflex/, ['Embases']],
  [/^technique$/, /^Boîte/, ['Boîte de dérivation']],
  [/^technique$/, /^Groupe/, ['Groupe de 4 prises']],
  [/^lampes$/, /./, ['Lampes']],
  [/^coulisses$/, /^(Glissière|Butée) de la raboteuse|^Patin/, [strip, screw('5 × 100')]],
  [/^coulisses$/, /./, [bar]],
  [/^butée$/, /^Appui de derrière/, [strip, screw('5 × 100')]],
  [/^butée$/, /^Appui/, [strip, screw('5 × 60')]],
  [/^butée$/, /lambourde/, [strip]],
  [/^butée$/, /./, [mdf]],
  [/^tiroirs$/, /^Coulisse/, ['Coulisses']],
  [/^tiroirs$/, /renfort/, [rib]],
  [/^tiroirs$/, /joue|façade/, [ply, screw('4 × 40')]],
  [/^tiroirs$/, /./, [mdf, screw('4 × 40')]],
  [/^aspirateur$/, /./, ['Aspirateur']],
  [/^tuyaux$/, /^Flexible/, ['Aspirateur']],
  [/^tuyaux$/, /^Réduction/, ['Réduction', 'Colliers']],
  [/^tuyaux$/, /^Raccord/, ['Raccord en Y', 'Colliers']],
  [/^tuyaux$/, /^Traverse/, [strip, screw('5 × 100')]],
  [/^tuyaux$/, /^Planchette/, [ply, screw('4 × 25')]],
  [/^tuyaux$/, /^Planche.*devant/, [ply, screw('5 × 50')]],
  [/^tuyaux$/, /^Planche/, [ply, screw('4 × 40')]],
  [/^tuyaux$/, /^(Tuyau|Prise)/, ['Tuyau souple', 'Embouts de tuyau', 'Colliers']],
  [/^vis$/, /du cadre/, [screw('5 × 60'), screw('5 × 100')]],
  [/^vis$/, /tiennent la machine|appuis de côté/, [screw('5 × 60')]],
  [/^vis$/, /planche des tuyaux, devant/, [screw('5 × 50')]],
  [/^vis$/, /planche des tuyaux, derrière/, [screw('4 × 40')]],
  [/^vis$/, /./, [screw('5 × 100')]],
  [/^(scie|raboteuse)$/, /^Caisson/, [strip, screw('5 × 60'), screw('5 × 100')]],
  [/^affleureuse$/, /^Traverse sous les pieds/, [strip, screw('5 × 60')]],
  [/^affleureuse$/, /^Planche de devant/, [ply]],
]
/** Ses machines, ses outils et ses bacs : hors de la liste, à sa demande. */
const OWNED = /^(scie|raboteuse|perceuse|laser|cnc|outils|bacs|équerre|boîtes)$/
export const isOwned = (part: string): boolean => OWNED.test(part)
export const buyNames = (part: string, label: string): string[] => RULES.find(([p, u]) => p.test(part) && u.test(label))?.[2] ?? []
/** Lignes de la liste pour des morceaux d'une pièce, sans doublon, dans l'ordre de la liste. */
export const buysOf = (list: Buy[], part: string, labels: string[]): Buy[] => {
  const names = new Set(labels.flatMap((label) => buyNames(part, label)))
  return list.filter((b) => [...names].some((n) => b.name.startsWith(n)))
}
/** Adresse d’une ligne dans la page « Achats », sans son dièse. */
export const buyLink = (b: Buy): string => `achats/${encodeURIComponent(b.name)}`
