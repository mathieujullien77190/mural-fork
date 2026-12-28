import { HEAD_SUNK, HOLE, holeCount, joinerCount, JOINER, jointsOf, lengths, type Layout } from './layout.ts'

/** Un lot de vis : ce qu'il traverse (mm), sa longueur, et ce qu'il doit trouver au bout. */
interface Lot {
  use: string
  size: 'M3' | 'M5'
  length: number
  head: 'bombée' | 'cylindrique' | 'fraisée'
  count: number
  /** Épaisseur entre le dessous de la tête et l'écrou ou le filetage. */
  through: number
  /** Grande rondelle sur le bois, comptée dans `through`. */
  washer?: true | 2
  /** Fournies avec les équerres, écrous en T compris. */
  kit?: true
  into: 'écrou freiné' | 'écrou' | 'écrou de rainure' | 'moteur' | 'rail'
}
/** Prise dans le filetage : au moins, au plus (fond du trou ou de la rainure). */
export const GRIP = { 'écrou freiné': [5, 9], écrou: [2.4, 9], 'écrou de rainure': [2.9, 5.6], moteur: [2.5, 4.5], rail: [15, 25] } as const

/** Toutes les vis à acheter. Celles des raccords sont fournies avec eux ; le servo tient dans son berceau, sans ses vis. */
export const screwLots = (l: Layout): Lot[] => {
  const lots: Lot[] = [
  { use: 'Rails entre les deux côtés du cadre, dans leurs bouts taraudés', size: 'M5', length: 60, head: 'bombée', count: 8, through: 41.2, washer: true, into: 'rail' },
  { use: 'Huit équerres aux coins du cadre', size: 'M5', length: 8, head: 'bombée', count: 16, through: 3, kit: true, into: 'écrou de rainure' },
  { use: 'Roues des deux rails, tête côté mur', size: 'M5', length: 40, head: 'bombée', count: 8, through: 32.1, into: 'écrou freiné' },
    { use: 'Roues du chariot du feutre, tête côté mur', size: 'M5', length: 40, head: 'bombée', count: 4, through: 33.1, into: 'écrou freiné' },
  { use: 'Montant sur ses deux chariots, tête côté mur', size: 'M5', length: 12, head: 'bombée', count: 8, through: 7.2, washer: true, into: 'écrou de rainure' },
  { use: 'Six équerres sur les côtés du montant', size: 'M5', length: 8, head: 'bombée', count: 6, through: 3, kit: true, into: 'écrou de rainure' },
  { use: 'Équerres des deux chariots, à travers leur plaque', size: 'M5', length: 16, head: 'bombée', count: 4, through: 9, into: 'écrou freiné' },
  { use: 'Équerre de l’anneau, sur la plaque du feutre', size: 'M5', length: 12, head: 'bombée', count: 1, through: 6, into: 'écrou freiné' },
  { use: 'Équerre du contact du feutre, sur le montant', size: 'M5', length: 8, head: 'bombée', count: 1, through: 3, kit: true, into: 'écrou de rainure' },
  { use: 'Planche du contact du feutre, sous son équerre', size: 'M5', length: 20, head: 'bombée', count: 1, through: 11.4, washer: 2, into: 'écrou freiné' },
  { use: 'Contacts, sur leur planche', size: 'M3', length: 12, head: 'cylindrique', count: 6, through: 7.6, into: 'écrou' },
  { use: 'Fond de la coque sur ses deux équerres', size: 'M5', length: 16, head: 'fraisée', count: 2, through: 9.5, into: 'écrou freiné' },
  { use: 'Potence du câble', size: 'M5', length: 12, head: 'bombée', count: 2, through: 7.2, washer: true, into: 'écrou de rainure' },
  { use: 'Plaques de bois derrière le montant', size: 'M5', length: 12, head: 'bombée', count: 4 * jointsOf(lengths(l).mast).length, through: 9, into: 'écrou de rainure' },
  { use: 'Attaches des courroies, au bout des rails', size: 'M5', length: 16, head: 'bombée', count: 8, through: 12, into: 'écrou de rainure' },
  { use: 'Support du moteur du feutre, avec entretoises de 14 mm', size: 'M5', length: 20, head: 'bombée', count: 4, through: 17, into: 'écrou de rainure' },
  { use: 'Moteurs des rails, tête noyée de 2 mm dans la plaque', size: 'M3', length: 16, head: 'fraisée', count: 8, through: 13, into: 'moteur' },
  { use: 'Moteur du feutre', size: 'M3', length: 6, head: 'cylindrique', count: 4, through: 3, into: 'moteur' },
  { use: 'Galets des courroies, écrou noyé dans la cale', size: 'M3', length: 20, head: 'cylindrique', count: 4, through: 16, into: 'écrou' },
  { use: 'Renvoi du haut, à travers le montant, tête noyée derrière', size: 'M3', length: 35, head: 'fraisée', count: 1, through: 29, into: 'écrou' },
  { use: 'Carte sur ses quatre appuis, écrou noyé dans l’appui', size: 'M3', length: 6, head: 'cylindrique', count: 4, through: 2.2, into: 'écrou' },
  { use: 'Porte-feutre sur la plaque du feutre', size: 'M3', length: 12, head: 'cylindrique', count: 4, through: 6, into: 'écrou' },
  { use: 'Les deux planches du porte-feutre, avec entretoises de 22 mm', size: 'M3', length: 35, head: 'cylindrique', count: 3, through: 28, into: 'écrou' },
  { use: 'Bride du servo, avec entretoises de 6 mm, écrou noyé dans le berceau', size: 'M3', length: 20, head: 'fraisée', count: 2, through: 16, into: 'écrou' },
  { use: 'Pince de la courroie du feutre', size: 'M3', length: 16, head: 'cylindrique', count: 2, through: 12, into: 'écrou' },
]
  return lots.filter((s) => s.count > 0)
}

/** Les vis en Markdown : fixation au mur, liste d'achat, puis où va chacune. */
export const screwTable = (l: Layout): string => {
  const lots = screwLots(l)
  const total = new Map<string, number>()
  const add = (name: string, n: number) => total.set(name, (total.get(name) ?? 0) + n)
  const bought = lots.filter((s) => !s.kit)
  for (const s of bought) add(`Vis ${s.size} × ${s.length}, tête ${s.head}`, s.count)
  add('Grandes rondelles M5, 15 mm de large', lots.reduce((n, s) => n + Number(s.washer ?? 0) * s.count, 0))
  for (const s of bought) add(s.into === 'écrou de rainure' ? `Écrous en T ${s.size} à bille, pour rainure de 6 mm` : `Écrous ${s.size}${s.size === 'M5' ? ' freinés' : ''}`, s.into === 'moteur' || s.into === 'rail' ? 0 : s.count)
  const n = holeCount(l)
  const sorted = [...total].filter(([, v]) => v).sort(([a], [b]) => a.localeCompare(b, 'fr', { numeric: true }))
  return `### Dans le mur : ${n} vis et ${n} chevilles

Vis à bois **3 × ${HOLE.screw}**, tête fraisée de **6 mm au plus** : elle entre dans la rainure sans toucher les pentes. Une vis de 3,5 a déjà une tête trop large. **${String(Math.round(HOLE.screw - (20 - HEAD_SUNK)))} mm** entrent dans le mur. Un seul trou dans le rail : foret à métal de **3,2 mm**.

| Ton mur | Cheville | Vis | Trou dans le mur |
|---|---|---|---|
| Béton, brique pleine | nylon **${HOLE.plugWidth} × ${HOLE.plug}** | **3 × ${HOLE.screw}** | ${HOLE.plugWidth} mm, profond de 40 mm |
| Brique creuse, parpaing | universelle **${HOLE.plugWidth} × ${HOLE.plug}** | **3 × ${HOLE.screw}** | ${HOLE.plugWidth} mm, sans percussion |
| Montant en bois | aucune | **3 × ${HOLE.screw}** | avant-trou de 2 mm |
| Placo seul | **ne va pas** : les chevilles à expansion demandent une vis plus grosse | | à revoir avant de percer |

### Pour la machine

| À acheter | Il en faut |
|---|---|
${sorted.map(([k, v]) => `| ${k} | ${v} |`).join('\n')}
| Raccords droits de ${JOINER.length} mm, avec leurs vis | ${joinerCount(l)} |

### Où va chaque vis

| Où | Vis | Nombre |
|---|---|---|
${lots.map((s) => `| ${s.use} | ${s.size} × ${s.length}, tête ${s.head}, dans ${s.into === 'moteur' ? 'le moteur' : s.into === 'rail' ? 'le bout du rail' : `un ${s.into}`}${s.washer ? ', grande rondelle' : ''}${s.kit ? ' (fournis avec les équerres)' : ''} | ${s.count} |`).join('\n')}

Les raccords ont leurs vis. Celles du servo ne servent pas : son berceau et sa bride le tiennent.`
}

/** Coupe d'un rail à l'endroit d'une vis, en SVG. */
export const seatDrawing = (): string => {
  const k = 9 // px par mm
  const slot = [[0, 4.6], [1.6, HOLE.mouth / 2], [1.6, 5.5], [2.6, 5.5], [HOLE.floor, HOLE.flat / 2]]
  const line = (pts: number[][]) => pts.map(([x, y]) => `${x * k} ${y * k}`).join('L')
  const right = [...slot.map(([d, w]) => [20 - d, -w]), ...slot.slice().reverse().map(([d, w]) => [20 - d, w])]
  const left = [...slot.map(([d, w]) => [d, w]), ...slot.slice().reverse().map(([d, w]) => [d, -w])]
  const box = (x: number, y: number, w: number, h: number, fill: string) => `<rect x="${x * k}" y="${y * k}" width="${w * k}" height="${h * k}" fill="${fill}"/>`
  const text = (x: number, y: number, s: string, anchor = 'middle') => `<text x="${x * k}" y="${y * k}" text-anchor="${anchor}" font-size="14" fill="currentColor">${s}</text>`
  const [z, r] = [20 - HEAD_SUNK, HOLE.head / 2]
  const tip = z - HOLE.screw
  const wall = -38
  return `<svg viewBox="0 0 640 260" role="img" aria-label="Coupe : la tête de 6 mm entre dans la rainure et se pose au bord du trou, sans toucher les pentes" style="width:100%;max-width:640px"><g transform="translate(355 122)">${box(wall, -12, -wall, 24, '#ddd5c8')}${box(-HOLE.plug, -HOLE.plugWidth / 2, HOLE.plug, HOLE.plugWidth, '#c43a2f')}<path d="M${line([[0, -10], [20, -10], ...right, [20, 10], [0, 10], ...left])}Z" fill="#b9c3ca" stroke="#59626a"/>${box(HOLE.floor, -HOLE.through / 2, 20 - 2 * HOLE.floor, HOLE.through, '#fff')}<path d="M${line([[z, -r], [z, r], [z - r + 1.45, 1.45], [tip + 4, 1.3], [tip, 0], [tip + 4, -1.3], [z - r + 1.45, -1.45]])}Z" fill="#59626a"/>${text(wall / 2, 14.2, `mur, cheville ${HOLE.plugWidth} × ${HOLE.plug}`)}${text(10, 12.2, 'rail')}${text(21, 0.5, 'tête de 6 mm', 'start')}</g></svg>`
}
