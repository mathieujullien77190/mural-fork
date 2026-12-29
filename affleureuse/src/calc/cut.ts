import { nameParts, type CutPanel } from '#lib/cut'
import { PLATES, type Plate, type Point } from './plates.ts'

/** Parties de la table, rangées ensemble autant que possible ; leur ordre et leur couleur sur les plans et dans le projet CNC. `id` : début du nom gravé. */
export const GROUPS = [
  { id: 'P', name: 'Plateau', color: '#cfe3f5', parts: ['table', 'anneau'] },
  { id: 'B', name: 'Butée', color: '#fbdcc0', parts: ['butee', 'aspiration', 'telephone', 'protecteur', 'presseurs', 'bras'] },
  { id: 'C', name: 'Caisson', color: '#d5ebcf', parts: ['caisson', 'zero', 'arret', 'pieds', 'crochets', 'ratelier', 'module-butee', 'boite', 'enrouleur'] },
  { id: 'H', name: 'Hauteur de la fraise', color: '#e6d6f0', parts: ['module-hauteur', 'chariot', 'collier'] },
] as const
export const groupOf = (plate: Plate): number => {
  const group = GROUPS.findIndex((g) => (g.parts as readonly string[]).includes(plate.part))
  if (group < 0) throw new Error(`${plate.label} : dans aucune partie de GROUPS`)
  return group
}

/** Anneau autour de la fraise : rayon ajouté à la découpe, pour qu'il entre en force. Le trait du laser mange de chaque côté. Estimé, pas essayé. */
export const RING_EXTRA = 0.2
const RING_SIDES = 96
const circle = (u: number, v: number, r: number): Point[] => Array.from({ length: RING_SIDES }, (_, i) => [u + r * Math.cos((2 * Math.PI * i) / RING_SIDES), v + r * Math.sin((2 * Math.PI * i) / RING_SIDES)])
/** Contour sans doublons ni points alignés, comme le projet CNC le nettoie avant de numéroter. */
const clean = (line: Point[]): Point[] => {
  const list = line.filter((q, i) => { const p = line[(i + line.length - 1) % line.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-3 })
  return list.filter((q, i) => {
    const [a, b] = [list[(i + list.length - 1) % list.length], list[(i + 1) % list.length]]
    return Math.abs((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0])) > 1e-6
  })
}
const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0

/** Pièces de gauche pareilles à celles de droite dans du 10 mm seulement : une lettre à part, pour que tous les noms restent ceux du plan quelle que soit l'épaisseur. */
const LEFT = ['Traverse du bas, dedans 1', 'Râtelier, tablette gauche']

/** Une planche du format `cnc-model` du projet CNC : u à droite, v vers le bas. */
export interface CncPanel extends CutPanel {
  category: string
  position: [number, number, number]
  rotation?: [number, number, number]
  /** Ronds gravés : centre, rayon, pas, rayon du dedans. */
  circles?: number[][]
  /** Mortaises que le projet CNC raccourcit de 0,4 mm, en épaisseurs : c'est ce que le trait du laser mange. */
  snugDepths: number[]
}
/** Toutes les pièces de bois, dans l'ordre de `PLATES`, à leur place dans la table montée. */
export const cncPanels = (): CncPanel[] => PLATES.map((plate) => {
  const group = GROUPS[groupOf(plate)]
  // à plat, vue de dessus, z va vers le bas ; debout, y monte : à retourner
  const down = ([u, v]: Point): Point => (plate.plane === 'xz' ? [r3(u), r3(v)] : [r3(u), r3(-v)])
  const ring = plate.part === 'anneau'
  const outer = clean((ring ? circle(0, 0, Math.max(...plate.outline.map(([u]) => u)) + RING_EXTRA) : plate.outline).map(down))
  const mid = [0, 1].map((k) => { const list = plate.outline.map((q) => q[k]); return (Math.min(...list) + Math.max(...list)) / 2 })
  const deep = plate.from + plate.t / 2
  const [x, y, z] = plate.plane === 'xy' ? [mid[0], mid[1], deep] : plate.plane === 'zy' ? [deep, mid[1], mid[0]] : [mid[0], deep, mid[1]]
  return {
    id: LEFT.includes(plate.label) ? 'G' : group.id,
    category: group.name,
    thickness: plate.t,
    outer,
    holes: [...plate.slots, ...plate.round.map(([u, v, r]) => circle(u, v, r))].map((hole) => clean(hole.map(down))),
    position: [r3(x), r3(y), r3(z)],
    ...(plate.plane === 'xz' ? { rotation: [-90, 0, 0] as [number, number, number] } : plate.plane === 'zy' ? { rotation: [0, -90, 0] as [number, number, number] } : {}),
    // creux qui ne traverse pas : son bord seulement, gravé sur le dessus
    ...(plate.sunk ? { circles: [[...down([plate.sunk[0], plate.sunk[1]]), plate.sunk[2], 0.25, plate.sunk[2] - 0.1]] } : {}),
    snugDepths: [1, 2],
  }
})
let names: Map<Plate, string> | undefined
/** Nom gravé par le projet CNC : « C-07 ». Deux pièces identiques ont le même. */
export const nameOf = (plate: Plate): string => (names ??= new Map(nameParts(cncPanels()).map((p, i) => [PLATES[i], p.name]))).get(plate)!
