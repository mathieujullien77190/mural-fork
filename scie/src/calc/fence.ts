import { nb } from '#lib/ui'
import { NEMA17, PULLEY } from '#lib/hardware'
import { FENCE_START, POST_X, RAIL, RAIL_X, SAW, START, layout, TALL, THIN, type Layout, type P3 } from './layout.ts'

/** Guide parallèle motorisé : ce qui s'ajoute au bois de `layout.ts`. Tout est en boîtes : la 3D et les contrôles en sortent. */
export type FenceMaterial = 'alu' | 'steel' | 'dark' | 'ply' | 'belt' | 'red' | 'brass'
export interface FencePart {
  part: 'rails-guide' | 'chariots' | 'molettes' | 'moteurs-guide' | 'courroies-guide' | 'contacts-guide' | 'carte'
  key: string
  label: string
  from: P3
  to: P3
  material: FenceMaterial
  /** Se déplace avec le guide. */
  moving: boolean
  /** Cylindre, le long de cet axe. */
  round?: 0 | 1 | 2
}
const half = SAW.blade.kerf / 2
/** Dessus des chariots : sous le plateau, pour que la planche passe au-dessus. */
const SHOE = { top: -1, long: 150 }
/** Axes des poulies, debout : distance au milieu du rail, vers le dehors, et hauteur des dents. Pareil devant et derrière. */
const DRIVE = { off: 39, y: -40 }
const IDLER_X = -45
export const RAIL_SCREW = 'Vis M5 × 80 du rail, à travers le poteau'
/** Largeur de coupe : de la dent de droite à la face du guide (mm). */
export const cutRange = (l: Layout) => ({ min: 20, max: Math.floor((RAIL_X.to(l) - SHOE.long - half) / 10) * 10 })
export const START_CUT = FENCE_START - half

export const fenceParts = (l: Layout): FencePart[] => {
  const out: FencePart[] = []
  const add = (part: FencePart['part'], key: string, label: string, material: FenceMaterial, from: P3, to: P3, moving = false, round?: 0 | 1 | 2) => out.push({ part, key, label, material, from, to, moving, round })
  /** Cylindre : centre du premier bout, axe, longueur. */
  const rod = (part: FencePart['part'], key: string, label: string, material: FenceMaterial, r: number, axis: 0 | 1 | 2, at: P3, long: number, moving = false) => {
    const [from, to] = [at.map((v) => v - r) as P3, at.map((v) => v + r) as P3]
    ;[from[axis], to[axis]] = [at[axis], at[axis] + long]
    add(part, key, label, material, from, to, moving, axis)
  }
  const [x0, x1] = [RAIL_X.from, RAIL_X.to(l)]
  const right = POST_X.droite(l)
  const w = RAIL.wide / 2
  const f = FENCE_START
  const railBottom = RAIL.top - RAIL.high
  const r = PULLEY.radius

  // les deux bouts se ressemblent, en miroir : `s` montre le dehors de la table
  const motorX = right + THIN / 2
  for (const [side, rail, s] of [['devant', l.rails.front, 1], ['derrière', l.rails.rear, -1]] as const) {
    /** De deux distances au milieu du rail, vers le dehors, à deux z rangés. */
    const z = (a: number, b: number): [number, number] => (s > 0 ? [rail + a, rail + b] : [rail - b, rail - a])
    const slab = (part: FencePart['part'], key: string, label: string, material: FenceMaterial, xs: [number, number], ys: [number, number], off: [number, number], moving = false) => {
      const [a, b] = z(...off)
      add(part, `${key}-${side}`, label, material, [xs[0], ys[0], a], [xs[1], ys[1], b], moving)
    }
    slab('rails-guide', 'rail', `Rail ${side} : profilé alu 20 × 40, ${nb(x1 - x0)} mm`, 'alu', [x0, x1], [railBottom, RAIL.top], [-w, w])

    // vis du rail : à travers le poteau, dans la fente basse. Trou large dans le bois : le rail se règle en hauteur
    for (const post of [POST_X.milieu, right])
      for (const x of [post + THIN / 2 - 15, post + THIN / 2 + 15]) {
        const screw = (material: FenceMaterial, radius: number, a: number, b: number) => rod('rails-guide', `vis-rail-${side}-${x}`, RAIL_SCREW, material, radius, 2, [x, RAIL.top - 30, z(a, b)[0]], b - a)
        screw('steel', 2.5, -w - TALL - 1, -w + 5)
        screw('steel', 7.5, -w - TALL - 1.2, -w - TALL)
        screw('steel', 4.2, -w - TALL - 6.2, -w - TALL - 1.2)
      }

    // ---- chariot : une semelle ; devant, deux joues en plus (celle du dedans est courte : elle passe au-dessus des poteaux), qui gardent le guide d'équerre. Celui de derrière suit, sans forcer ----
    const long: [number, number] = [f, f + SHOE.long]
    slab('chariots', 'chariot', `Chariot ${side}, contreplaqué de 10 mm`, 'ply', long, [RAIL.top, SHOE.top], [-19, 20], true)
    if (side === 'devant') slab('chariots', 'chariot', '', 'ply', long, [RAIL.top - 10, RAIL.top], [-20, -10], true)
    // dehors : la joue entière devant, une patte courte derrière, avec du jeu sur le rail
    slab('chariots', 'chariot', '', 'ply', side === 'devant' ? long : [f + 5, f + 45], [-45, RAIL.top], side === 'devant' ? [10, 20] : [12, 20], true)
    slab('chariots', 'chariot', 'Cale de 2 mm sous le guide', 'alu', [f, f + THIN], [SHOE.top, 1], [-15, 15], true)
    const near = DRIVE.off - r
    slab('chariots', 'chariot', 'Pince de la courroie', 'ply', [f + 5, f + 45], [-46, -34], [20, near - 0.7], true)
    slab('chariots', 'chariot', 'Pince de la courroie', 'alu', [f + 5, f + 45], [-46, -34], [near + 0.7, near + 2.7], true)

    // ---- molette : tige M5, écrou marteau dans la fente du rail ----
    const knob = (label: string, material: FenceMaterial, radius: number, y: number, tall: number) => rod('molettes', `molette-${side}`, label, material, radius, 1, [f + THIN / 2, y, rail], tall, true)
    knob(`Molette ${side} : tige M5, écrou marteau dans le rail`, 'steel', 2.5, RAIL.top - 6, 90)
    knob('', 'steel', 7.5, 65, 1.2)
    knob('', 'red', 20, 66.2, 16)

    // ---- courroie en boucle, à plat : le chariot est pincé sur le brin du dedans ----
    for (const k of [-1, 1]) slab('courroies-guide', 'courroie', 'Courroie GT2 de 6 mm', 'belt', [IDLER_X, motorX], [DRIVE.y - 3, DRIVE.y + 3], [DRIVE.off + k * r - 0.7, DRIVE.off + k * r + 0.7])
    const axis = rail + s * DRIVE.off
    rod('moteurs-guide', `moteur-${side}`, `Moteur NEMA 17, ${side}`, 'steel', r - 0.7, 1, [motorX, DRIVE.y - 4, axis], 8)
    rod('courroies-guide', `renvoi-${side}`, 'Poulie de renvoi', 'steel', r - 0.7, 1, [IDLER_X, DRIVE.y - 4, axis], 8)

    // ---- moteur debout, pendu à une plaque vissée sous le rail ----
    const [m, deck] = [NEMA17.size / 2, railBottom - 4]
    slab('moteurs-guide', 'moteur', '', 'dark', [motorX - m, motorX + m], [deck - NEMA17.body, deck], [DRIVE.off - m, DRIVE.off + m])
    slab('moteurs-guide', 'moteur', '', 'alu', [motorX - 29, motorX + 29], [deck, railBottom], [-w, 60])
    rod('moteurs-guide', `moteur-${side}`, '', 'steel', 2.5, 1, [motorX, deck, axis], NEMA17.shaft)
    slab('courroies-guide', 'renvoi', 'Patte du renvoi', 'steel', [x0, x0 + 32], [railBottom - 4, railBottom], [-18, 48])
    rod('courroies-guide', `renvoi-${side}`, 'Axe du renvoi', 'steel', 2.5, 1, [IDLER_X, railBottom - 8, axis], 26)

    // ---- contact au bout droit ----
    slab('contacts-guide', 'contact', `Contact de fin de course, ${side}`, 'dark', [x1, x1 + 12], [-26, -2], [-w, w])
  }
  // ---- la carte, sur le poteau de devant à droite ----
  add('carte', 'carte', 'Boîte de la carte MKS DLC32', 'dark', [right - 45, -375, 245], [right, -255, 355])
  return out
}

// ---- réglages de la carte ----
export const STEPS_PER_MM = (200 * 8) / PULLEY.perTurn
export const PULLOFF = 1.5
/** Le fichier de la carte vaut pour la table de départ. */
export const HOME = cutRange(layout(START)).max + PULLOFF
export const SPEED = 3000 // mm/min
/** Le bout libre du rail de devant : ce qu'il plie sous une charge (mm). Profilé 20 × 40 debout, inertie estimée. */
export const railSag = (newtons: number): number => (newtons * (POST_X.milieu - 20) ** 3) / (3 * 69000 * 40000)
export const fenceTable = (l: Layout): string => {
  const { min, max } = cutRange(l)
  const beam = l.rails.front - l.rails.rear
  const rows = [
    ['Largeur de coupe avec le guide', `**${nb(min)} à ${nb(max)} mm**`],
    ['Un pas de moteur', `${nb(1 / STEPS_PER_MM, 2)} mm en théorie`],
    ['Bout libre du rail de devant, 5 kg posés dessus', `plie de ${nb(railSag(50), 1)} mm`],
    ['Longueur du guide', `${nb(beam + 40)} mm, d’un bout à l’autre de la table`],
    ['Guide poussé de côté au milieu, 5 kg', `plie de ${nb((50 * beam ** 3) / (48 * 9000 * ((TALL * THIN ** 3) / 12)), 1)} mm`],
    ['Force de chaque moteur, à l’arrêt', `environ ${nb(NEMA17.torque / PULLEY.radius)} N`],
  ]
  return ['| Mesure | Valeur |', '|---|---|', ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n')
}
export const fenceList = (l: Layout): string => {
  const long = RAIL_X.to(l) - RAIL_X.from
  const loop = (x: number) => Math.ceil((2 * (x - IDLER_X) + 2 * Math.PI * PULLEY.radius + 60) / 10) * 10
  const right = POST_X.droite(l)
  const rows: [string, number | string, string][] = [
    [`Profilé alu 20 × 40, fente de 6, ${nb(long)} mm`, 2, 'Les deux rails'],
    ['Moteur NEMA 17 plat', 2, 'Un par rail'],
    ['Plaque alu de 4 mm, 58 × 70 mm', 2, 'Tient le moteur, sous le rail'],
    ['Vis M5 × 80 et rondelle large', 8, 'Deux par poteau, B, C, H et I'],
    ['Poulie GT2 de 16 dents, axe de 5 mm', 2, 'Sur les moteurs'],
    ['Poulie de renvoi lisse, axe de 5 mm', 2, 'Au bout gauche des rails'],
    ['Courroie GT2 de 6 mm', `${nb((2 * loop(right + THIN / 2)) / 1000, 2)} m`, 'Deux boucles, le chariot ferme chacune'],
    ['Contact de fin de course', 2, 'Au bout droit des rails'],
    ['Carte MKS DLC32 V2.1, 2 pilotes TMC2209', 1, 'Dans une boîte fermée, à l’abri de la sciure'],
    ['Alimentation 20 V', 1, 'La même que les autres machines'],
    ['Molette M5, tige M5 de 90 mm, rondelle', 2, 'Le blocage, dessus'],
    ['Écrou marteau M5 pour fente de 6', 18, 'Vis des rails, molettes, plaques des moteurs et des renvois'],
    ['Contreplaqué de 10 mm', '1 chute', 'Les deux chariots'],
  ]
  return ['| Pièce | Nombre | Où |', '|---|---|---|', ...rows.map(([a, b, c]) => `| ${a} | **${b}** | ${c} |`)].join('\n')
}
