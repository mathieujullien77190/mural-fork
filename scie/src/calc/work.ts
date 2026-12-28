import { nb } from '#lib/ui'
import { SAW, type Layout, type P3 } from './layout.ts'
import type { Verdict } from './levels.ts'
import { boltOn, PRESS, SLED } from './sled.ts'

/** Un bois à couper dans la page « Simulation » : `long` de l'avant à l'arrière, `wide` de gauche à droite. Vitesses et masses estimées. */
export interface Job {
  id: string
  label: string
  /** Au guide parallèle, ou en travers sur le traîneau. */
  kind: 'guide' | 'traineau'
  long: number
  wide: number
  thick: number
  /** Largeur gardée à droite de la lame, au départ. */
  cut: number
  /** mm par seconde. */
  feed: number
  /** kg par m³. */
  density: number
  solid: boolean
}
export const JOBS: readonly Job[] = [
  { id: 'planche', label: 'Planche de 2 m × 60 cm, au guide', kind: 'guide', long: 2000, wide: 600, thick: 18, cut: 300, feed: 50, density: 650, solid: false },
  { id: 'chevron', label: 'Chevron de 3 m, dans la longueur, au guide', kind: 'guide', long: 3000, wide: 64, thick: 58, cut: 30.6, feed: 25, density: 500, solid: true },
  { id: 'planche-travers', label: 'Planche de 80 × 30 cm, en travers, au traîneau', kind: 'traineau', long: 300, wide: 800, thick: 18, cut: 250, feed: 50, density: 650, solid: false },
  { id: 'chevron-travers', label: 'Chevron de 1 m, en travers, au traîneau', kind: 'traineau', long: 64, wide: 1000, thick: 58, cut: 250, feed: 25, density: 500, solid: true },
]
const half = SAW.blade.kerf / 2
const R = SAW.blade.radius
/** Fiche Bosch : hauteur de coupe à 90°. */
export const MOST = 79
export const bottomOf = (j: Job): number => (j.kind === 'traineau' ? SLED.base : 0)
/** Lame réglée 5 mm au-dessus du bois. */
export const bladeUp = (j: Job): number => bottomOf(j) + j.thick + 5
/** Devant de la lame (z) à une hauteur donnée. */
const edge = (up: number, y: number) => Math.sqrt(R ** 2 - (y - up + R) ** 2)
/** Bout avant du bois au départ, et son bout arrière à la fin : passé le couteau diviseur. */
const [NEAR, PAST] = [130, -170]
/** Traîneau au départ : le bois juste devant la lame. */
export const sledStart = (j: Job): number => Math.ceil(j.long + edge(bladeUp(j), 0) + 10)
/** Le temps de descendre les cales de serrage du traîneau, avant d'avancer (s). */
const squeeze = (j: Job): number => (j.kind === 'traineau' ? 2 : 0)
/** Cales de serrage : hauteur de leur boulon (y), du plus haut jusqu'à ce qu'elles touchent le bois, et retournées ou non. */
export const pressAt = (j: Job, time: number): { bolt: number; flipped: boolean } => ({ bolt: PRESS.rest + (boltOn(j.thick) - PRESS.rest) * Math.min(1, time / squeeze(j)), flipped: j.thick > PRESS.flip })
export const duration = (j: Job): number => squeeze(j) + (j.kind === 'guide' ? NEAR + j.long - PAST : sledStart(j)) / j.feed
export interface Pose {
  /** Bout du bois vers la sortie (z). */
  lead: number
  /** Morceaux de bois : pas encore coupé, à droite, à gauche. */
  pieces: { from: P3; to: P3 }[]
  phase: 'serrage' | 'avant' | 'coupe' | 'fini'
}
export const poseAt = (j: Job, cut: number, time: number): Pose => {
  const lead = (j.kind === 'guide' ? NEAR : sledStart(j) - j.long) - j.feed * Math.max(0, Math.min(time, duration(j)) - squeeze(j))
  const tail = lead + j.long
  const [low, up] = [bottomOf(j), bladeUp(j)]
  const kerf = Math.min(tail, Math.max(lead, edge(up, low + j.thick)))
  const right = half + cut
  const piece = (x0: number, x1: number, z0: number, z1: number) => ({ from: [x0, low, z0] as P3, to: [x1, low + j.thick, z1] as P3 })
  const pieces = [piece(right - j.wide, right, kerf, tail), piece(half, right, lead, kerf), piece(right - j.wide, -half, lead, kerf)].filter((p) => p.to[2] - p.from[2] > 0.01)
  return { lead, pieces, phase: time < squeeze(j) ? 'serrage' : kerf <= lead ? 'avant' : kerf >= tail ? 'fini' : 'coupe' }
}
/** Largeurs qui laissent du bois des deux côtés. */
export const mostCut = (j: Job): number => j.wide - 2 * half - 5
export const massOf = (j: Job): number => (j.long * j.wide * j.thick * j.density) / 1e9
/** Servantes à rouleau (z) : devant, elle porte tant que le bois n'est pas sur la table ; derrière, seulement s'il bascule. */
export const standsAt = (l: Layout, j: Job): { front: number; rear: number | null } => {
  const last = PAST - j.long / 2
  return { front: SAW.depth / 2 + j.long / 2 - 100, rear: last < l.end + 100 ? last - 150 : null }
}
/** Ce qu'il faut porter ou retenir au bout du bois, sans servante (kg). */
export const effort = (l: Layout, j: Job): { front: number; rear: number } => {
  const [m, table] = [massOf(j), SAW.depth / 2]
  const [first, last] = [NEAR + j.long / 2, PAST - j.long / 2]
  return { front: (m * Math.max(0, first - table)) / (NEAR + j.long - table), rear: (m * Math.max(0, l.end - last)) / (PAST - l.end) }
}
export const advice = (l: Layout, j: Job, cut: number, stands: boolean): Verdict[] => {
  const m = (mm: number) => `${nb(mm / 1000, 1)} m`
  const kg = (v: number) => `${nb(v, 1)} kg`
  const lines: Verdict[] = [{ ok: true, text: `Lame à ${nb(bladeUp(j))} mm au-dessus du plateau, 5 mm de plus que le bois. Couteau diviseur en place.` }]
  if (j.kind === 'traineau')
    return [
      ...lines,
      { ok: true, text: 'Le guide parallèle est enlevé. La butée de fin arrête le traîneau avant que la lame sorte de sa boîte, derrière elle.' },
      { ok: true, text: `Une petite cale de chaque côté de la lame, bout ${j.thick > PRESS.flip ? 'court' : 'long'} en bas : descends-la sur le bois et serre sa molette à la main, scie arrêtée.` },
      { ok: false, text: 'Le protecteur ne passe pas avec le traîneau : la lame est découverte au-dessus du bois. Garde les mains à plus de 15 cm, hors de la ligne de coupe, et le bois contre la butée. Arrête la scie avant de reprendre les morceaux.' },
    ]
  lines[0].text = lines[0].text.replace('Couteau diviseur en place.', 'Couteau diviseur et protecteur en place.')
  const [need, at] = [effort(l, j), standsAt(l, j)]
  lines.push({ ok: true, text: `Place à prévoir : ${m(NEAR + j.long - SAW.depth / 2)} devant la scie, ${m(l.end - (PAST - j.long))} derrière la table.` })
  lines.push(stands
    ? { ok: true, text: `Servante devant, à ${m(at.front - SAW.depth / 2)} de la scie : elle porte le bois au départ.` }
    : { ok: false, text: `Sans servante devant : au départ, tu portes ${kg(need.front)} au bout du bois, sur ${kg(massOf(j))}.` })
  if (at.rear === null) lines.push({ ok: true, text: 'Derrière, la table de sortie porte le bois jusqu’au bout.' })
  else if (stands) lines.push({ ok: true, text: `Servante derrière, à ${m(l.end - at.rear)} de la table : le bois ne bascule pas à la fin.` })
  else lines.push({ ok: false, text: need.rear > 0 ? `Sans servante derrière : le bois bascule à la fin et se relève côté lame, comme avec ${kg(need.rear)} de trop au bout. N’appuie pas dessus près de la lame : mets une servante, ou quelqu’un derrière la table.` : 'Sans servante derrière : à la fin, le bois est tout près de basculer.' })
  if (cut < 120) lines.push({ ok: false, text: `Bande de ${nb(cut, 1)} mm entre la lame et le guide : un poussoir, jamais la main.` })
  if (j.solid) lines.push({ ok: false, text: 'Bois massif : la fente peut s’ouvrir et coincer le bois contre le guide, derrière la lame. Ajoute une fausse joue qui s’arrête au niveau de la lame.' })
  return lines
}
