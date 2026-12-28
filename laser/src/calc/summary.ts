import { boltCounts, slotNuts } from './bolts.ts'
import { DRIVER, forces } from './forces.ts'
import { AREA, BARS, CHAIN, CHAIN_X, CHAIN_Z, HEAD_DRIVE, LID, FLOOR, SIDE, SLAT, WALL, WOOD } from './layout.ts'
import { CUTS, MACHINE } from './motion.ts'

const nb = (v: number, digits = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: digits })
const table = (head: string[], rows: (string | number)[][]) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')

/** Longueur de chaque chaîne (mm), arrondie au mètre du commerce à recouper. */
export const chainLengths = () => [CHAIN_X, CHAIN_Z].map((c) => Math.ceil((c.run + Math.PI * CHAIN.radius) / CHAIN.pitch) * CHAIN.pitch)
/** Courroies à couper (mm) : une par longeron, une boucle sur la poutre, attaches comprises. */
export const belts = () => ({ side: SIDE.length + 120, head: 4 * HEAD_DRIVE.z + 40 + 80 })
/** Morceaux de profilé, par section puis longueur. */
export const cuts = () => {
  const out = new Map<string, { size: string; length: number; count: number; use: Set<string> }>()
  for (const b of BARS) {
    const e = out.get(`${b.size}:${b.length}`) ?? { size: b.size, length: b.length, count: 0, use: new Set<string>() }
    e.count++
    e.use.add(b.label)
    out.set(`${b.size}:${b.length}`, e)
  }
  return [...out.values()].sort((a, b) => b.size.localeCompare(a.size) || b.length - a.length)
}
const BAR = 2000
const KERF = 4
/** Barres de 2 m à acheter pour une section : les plus longs morceaux d'abord. */
export const stock = (size: string): number => {
  const left: number[] = []
  for (const c of cuts().filter((e) => e.size === size)) for (let i = 0; i < c.count; i++) {
    // un morceau de 2004 mm se commande à la cote
    if (c.length > BAR) continue
    const k = left.findIndex((v) => v >= c.length)
    if (k < 0) left.push(BAR - c.length - KERF)
    else left[k] -= c.length + KERF
  }
  return left.length
}
export const cutTable = (): string => table(['Profilé', 'Longueur (mm)', 'Nombre', 'Où'], cuts().map((c) => [c.size.replace('x', ' × '), nb(c.length), c.count, [...c.use].join(', ')]))
export const stockTable = (): string => table(['Profilé', 'Barres de 2 m', 'En plus, à la cote'], ['40x80', '40x40', '20x40', '20x20'].map((s) => {
  const over = cuts().filter((c) => c.size === s && c.length > BAR)
  return [s.replace('x', ' × '), stock(s), over.map((c) => `${c.count} de ${nb(c.length)} mm`).join(', ') || '—']
}))
export const screwTable = (): string => `${table(['Vis', 'Nombre', 'Où'], boltCounts().map((b) => [b.name, b.count, b.uses.join(', ')]))}\n\nÉcrous en T pour rainure de 8 mm : ${slotNuts().map((n) => `**${n.count}** en ${n.size}`).join(', ')}.`
export const speedTable = (): string => table(['Contreplaqué', 'Passes', 'Vitesse de chaque passe', 'Temps par mètre'], CUTS.map((c) => [`${c.thick} mm`, c.passes, `${nb(c.speed)} mm/min`, `${nb((1000 * c.passes) / c.speed)} min`]))
export const summary = (): string => {
  const f = forces()
  return table(['Mesure', 'Valeur'], [
    ['Zone du laser', `${AREA.x[1] - AREA.x[0]} × ${AREA.z[1] - AREA.z[0]} mm`],
    ['Plus grande plaque', `${WOOD.length} × ${WOOD.width} × ${WOOD.thick} mm`],
    ['Place au sol, sans le tuyau', `${2 * WALL.x} × ${2 * WALL.z + 89} mm, haut de ${LID.top + 35 - FLOOR} mm`],
    ['Tout ce qui roule', `environ ${nb(f.moving)} kg, dont ${nb(f.head)} pour la tête`],
    ['Poussée d’un moteur à l’arrêt', `${nb(f.pull, 0)} N (${nb(f.pull / 9.81)} kg), à ${nb(DRIVER.amps)} A`],
    ['Part utilisée au démarrage', `poutre ${nb(f.effortX * 100, 0)} %, tête ${nb(f.effortZ * 100, 0)} %`],
    ['Déplacement laser éteint', `${MACHINE.moveSpeed} mm/s, accélération ${MACHINE.acceleration} mm/s²`],
    ['Poutre, creux au milieu', `${nb(f.sagBeam, 2)} mm`],
    ['Longeron, creux au milieu', `${nb(f.sagSide, 2)} mm`],
    ['Lame sous une plaque de 15 mm', `${nb(f.sagSlat, 2)} mm sur ${nb(SLAT.length)} mm`],
    ['Poutre courbée par l’élan de la tête', `${nb(f.sway, 3)} mm`],
    ['Capot', `environ ${nb(f.lid)} kg ; ${nb(f.lift)} kg à lever à la main, vérins compris`],
    ['Profilés et grands rails', `environ ${nb(f.frame, 0)} kg`],
  ])
}
