import { HEAD_SUNK, HOLE, holeCount, joinerCount, JOINER, jointsOf, lengths, PENS, type Layout } from './layout.ts'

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
  { use: 'Pièce ronde du contrepoids, avec une rondelle', size: 'M5', length: 65, head: 'bombée', count: 1, through: 56.5, into: 'écrou freiné' },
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
  for (const s of lots) add(s.into === 'écrou de rainure' ? `Écrous de rainure ${s.size}, pour rainure de 6 mm` : `Écrous ${s.size}${s.size === 'M5' ? ' freinés' : ''}`, s.into === 'moteur' ? 0 : s.count)
  const n = holeCount(l)
  const sorted = [...total].filter(([, v]) => v).sort(([a], [b]) => a.localeCompare(b, 'fr', { numeric: true }))
  return `### Dans le mur : ${n} vis et ${n} chevilles

Vis à **tête fraisée de 10 mm**, sans rondelle : la tête remplit le trou du rail. Elle traverse le rail, et **${String(Math.round(HOLE.screw - (20 - HEAD_SUNK))).replace('.', ',')} mm** entrent dans le mur. Pour le rail : forets à métal ordinaires de **5,5 mm** et **10 mm**.

| Ton mur | Cheville | Vis | Trou dans le mur |
|---|---|---|---|
| Béton, brique pleine | nylon **8 × 40** | **5 × ${HOLE.screw}**, tête fraisée | 8 mm, profond de 55 mm |
| Brique creuse, parpaing | universelle, qui se noue, **8 × 40** | **5 × ${HOLE.screw}**, tête fraisée | 8 mm, sans percussion |
| Placo de 13 mm | métallique à expansion **M5 × 52** | **M5 × 70**, tête fraisée, à la place de la sienne | écrit sur la boîte |
| Montant en bois | aucune | **5 × ${HOLE.screw}**, tête fraisée | avant-trou de 3 mm |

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

/** Coupe d'un rail à l'endroit d'une vis, en SVG : sans le second trou, et avec. */
export const seatDrawing = (): string => {
  const k = 7 // px par mm
  /** Profilé vu de bout, au droit d'une rainure : le mur à gauche, la face à droite. */
  const profile = (drilled: boolean) => {
    const slot = [[0, 4.6], [1.6, 3.1], [1.6, 5.5], [2.6, 5.5], [HOLE.floor, 2.9]]
    const face = drilled ? [[0, 5], [1.6, 5], [1.6, 5.5], [2.6, 5.5], [3.23, 5], [HOLE.depth, 5], [HEAD_SUNK + 2.25, 2.75], [HOLE.floor, 2.75]] : slot
    const right = [...face.map(([d, w]) => [20 - d, -w]), ...face.slice().reverse().map(([d, w]) => [20 - d, w])]
    const left = [...slot.map(([d, w]) => [d, w]), ...slot.slice().reverse().map(([d, w]) => [d, -w])]
    return `M${[[0, -10], [20, -10], ...right, [20, 10], [0, 10], ...left].map(([x, y]) => `${x * k} ${y * k}`).join('L')}Z`
  }
  const box = (x: number, y: number, w: number, h: number, fill: string) => `<rect x="${x * k}" y="${y * k}" width="${w * k}" height="${h * k}" fill="${fill}"/>`
  const text = (x: number, y: number, s: string) => `<text x="${x * k}" y="${y * k}" text-anchor="middle" font-size="13" fill="currentColor">${s}</text>`
  /** Vis, dessus de la tête en z. */
  const screw = (z: number) => `<path d="M${[[z, -4.9], [z, 4.9], [z - 2.5, 2.4], [-14, 2.4], [-14, -2.4], [z - 2.5, -2.4]].map(([x, y]) => `${x * k} ${y * k}`).join('L')}Z" fill="#59626a"/>`
  const view = (at: number, drilled: boolean, title: string) =>
    `<g transform="translate(${at} 125)">${box(-14, -13, 14, 26, '#ddd5c8')}<path d="${profile(drilled)}" fill="#b9c3ca" stroke="#59626a"/>${box(0, -HOLE.through / 2, 20 - HOLE.floor, HOLE.through, '#fff')}${box(-14, -4, 14, 8, '#c43a2f')}${screw(drilled ? 20 - HEAD_SUNK : 21.4)}${text(3, -14.4, title)}${text(-7, 15, 'mur')}${text(10, 15, 'rail')}</g>`
  return `<svg viewBox="0 0 640 250" role="img" aria-label="Coupe du rail : sans le trou de 10 mm, la tête de vis reste coincée à l’entrée de la rainure et dépasse ; avec, elle descend et se centre dans le cône" style="width:100%;max-width:640px">${view(115, false, 'Petit trou seul : la tête coince et dépasse')}${view(430, true, 'Avec le trou de 10 mm : elle se centre')}</svg>`
}
