import { HOLE, holeCount, joinerCount, JOINER, jointsOf, lengths, PENS, type Layout } from './layout.ts'

/** Un lot de vis : ce qu'il traverse (mm), sa longueur, et ce qu'il doit trouver au bout. */
interface Lot {
  use: string
  size: 'M3' | 'M5'
  length: number
  head: 'bombée' | 'cylindrique' | 'fraisée'
  count: number
  /** Épaisseur entre le dessous de la tête et l'écrou ou le filetage. */
  through: number
  into: 'écrou freiné' | 'écrou' | 'écrou de rainure' | 'moteur'
}
/** Prise dans le filetage : au moins, au plus (fond du trou ou de la rainure). */
export const GRIP = { 'écrou freiné': [5, 9], écrou: [2.4, 9], 'écrou de rainure': [2.9, 5.6], moteur: [2.5, 4.5] } as const

/** Toutes les vis à acheter. Celles des raccords et des servos sont fournies avec eux. */
export const screwLots = (l: Layout): Lot[] => {
  const lots: Lot[] = [
  { use: 'Roues des deux rails, tête côté mur', size: 'M5', length: 40, head: 'bombée', count: 8, through: 32.1, into: 'écrou freiné' },
    { use: 'Roues du chariot des feutres, tête côté mur', size: 'M5', length: 40, head: 'bombée', count: 4, through: 33.1, into: 'écrou freiné' },
  { use: 'Montant sur ses deux chariots', size: 'M5', length: 10, head: 'bombée', count: 8, through: 6, into: 'écrou de rainure' },
  { use: 'Carte sur le montant', size: 'M5', length: 10, head: 'bombée', count: 2, through: 6.5, into: 'écrou de rainure' },
  { use: 'Potence du câble', size: 'M5', length: 10, head: 'bombée', count: 2, through: 6, into: 'écrou de rainure' },
  { use: 'Plaques de bois derrière le montant', size: 'M5', length: 12, head: 'bombée', count: 4 * jointsOf(lengths(l).mast).length, through: 9, into: 'écrou de rainure' },
  { use: 'Attaches des courroies, au bout des rails', size: 'M5', length: 16, head: 'bombée', count: 4, through: 12, into: 'écrou de rainure' },
  { use: 'Support du moteur des feutres, avec entretoises de 14 mm', size: 'M5', length: 20, head: 'bombée', count: 4, through: 17, into: 'écrou de rainure' },
  { use: 'Renvoi du contrepoids, 2 écrous', size: 'M5', length: 60, head: 'bombée', count: 1, through: 53.5, into: 'écrou freiné' },
  { use: 'Moteurs des rails, tête noyée de 2 mm dans la plaque', size: 'M3', length: 16, head: 'fraisée', count: 8, through: 13, into: 'moteur' },
  { use: 'Moteur des feutres', size: 'M3', length: 6, head: 'cylindrique', count: 4, through: 3, into: 'moteur' },
  { use: 'Galets des courroies, écrou noyé dans la cale', size: 'M3', length: 20, head: 'cylindrique', count: 4, through: 16, into: 'écrou' },
  { use: 'Renvoi du haut, à travers le montant, tête noyée derrière', size: 'M3', length: 35, head: 'fraisée', count: 1, through: 29, into: 'écrou' },
  { use: 'Carte sur son support', size: 'M3', length: 12, head: 'cylindrique', count: 4, through: 8, into: 'écrou' },
  { use: 'Porte-feutres sur la plaque des feutres', size: 'M3', length: 12, head: 'cylindrique', count: 4, through: 6, into: 'écrou' },
  { use: 'Les deux planches du porte-feutres, avec entretoises de 22 mm', size: 'M3', length: 35, head: 'cylindrique', count: 4, through: 28, into: 'écrou' },
  { use: 'Pince de la courroie des feutres', size: 'M3', length: 16, head: 'cylindrique', count: 2, through: 12, into: 'écrou' },
]
  return lots.filter((s) => s.count > 0)
}

/** Les vis en Markdown : fixation au mur, liste d'achat, puis où va chacune. */
export const screwTable = (l: Layout): string => {
  const lots = screwLots(l)
  const total = new Map<string, number>()
  const add = (name: string, n: number) => total.set(name, (total.get(name) ?? 0) + n)
  for (const s of lots) add(`Vis ${s.size} × ${s.length}, tête ${s.head}`, s.count)
  for (const s of lots) add(s.into === 'écrou de rainure' ? `Écrous de rainure ${s.size}, pour rainure de 6 mm` : `Écrous ${s.size}${s.size === 'M5' ? ' freinés' : ''}`, s.into === 'moteur' ? 0 : s.use.includes('2 écrous') ? 2 : s.count)
  const n = holeCount(l)
  const sorted = [...total].filter(([, v]) => v).sort(([a], [b]) => a.localeCompare(b, 'fr', { numeric: true }))
  return `### Dans le mur : ${n} vis et ${n} chevilles

La vis traverse ${String(20 - HOLE.floor).replace('.', ',')} mm de rail, le reste entre dans le mur. Tête ronde de **10 mm au plus**, jamais fraisée.

| Ton mur | Cheville | Vis | Trou dans le mur |
|---|---|---|---|
| Béton, brique pleine | nylon **8 × 40** | **5 × ${HOLE.screw}**, tête ronde | 8 mm, profond de 55 mm |
| Brique creuse, parpaing | universelle, qui se noue, **8 × 40** | **5 × ${HOLE.screw}**, tête ronde | 8 mm, sans percussion |
| Placo de 13 mm | métallique à expansion **M5 × 52** | **M5 × 70**, tête ronde, à la place de la sienne | écrit sur la boîte |
| Montant en bois | aucune | **5 × ${HOLE.screw}**, tête ronde | avant-trou de 3 mm |

En placo, pose et serre d'abord la cheville avec **sa** vis et sa pince, puis remplace la vis.

### Pour la machine

| À acheter | Il en faut |
|---|---|
${sorted.map(([k, v]) => `| ${k} | ${v} |`).join('\n')}
| Raccords droits de ${JOINER.length} mm, avec leurs vis | ${joinerCount(l)} |

### Où va chaque vis

| Où | Vis | Nombre |
|---|---|---|
${lots.map((s) => `| ${s.use} | ${s.size} × ${s.length}, tête ${s.head}, dans ${s.into === 'moteur' ? 'le moteur' : `un ${s.into}`} | ${s.count} |`).join('\n')}

Les ${PENS.length} servos et les raccords ont leurs vis. Les contacts : 2 petites vis M2 × 12 chacun, à vérifier sur les trous du modèle reçu.`
}
