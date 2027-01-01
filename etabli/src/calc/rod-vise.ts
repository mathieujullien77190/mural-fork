import { PANEL, THIN, TALL, BATTEN, type P3 } from './layout.ts'

/**
 * Cale-tige, à la demande de l'utilisateur : tenir une tige filetée ou un rond de 4 à 18 mm pour le couper à la scie à métaux, sans qu'il roule. Proposé, pas essayé.
 * Un bloc de chevron, un V en travers sur chaque face : petit dessus, grand dessous, on le retourne. Une mâchoire plate serrée par deux vis M8 qui montent de la semelle ; la semelle accroche le bord de la table et se serre à deux serre-joints.
 * `x` : le milieu du bloc sur la table ; `long` : bloc et mâchoire, d'avant en arrière ; `mid` : la tige, depuis le bord ; `bolts` : de la tige à chaque vis ; `small`, `large` : profondeur des V, à 90° ; `flip` : premier diamètre du grand ; `left`, `right` : la semelle, de chaque côté du bloc ; `deep` : sa profondeur ; `lip` : largeur du talon ; `clamps` : les serre-joints ; `cut` : du milieu du bloc au trait ; `rest` : du bloc à l'appui ; `screw` : les vis ; `sunk` : leur tête, noyée dessous.
 */
export const VISE = { x: -716, long: 140, mid: -110, bolts: 40, small: 3.5, large: 11, flip: 10, min: 4, max: 18, left: 90, right: 125, deep: 200, lip: 80, clamps: [-70, 105], cut: 38, rest: -230, screw: 120, sunk: 8 }
/** Une tige de `d` : dans quel V, et son centre puis son dessus, comptés depuis la face du bloc. */
export const seat = (d: number) => {
  const deep = d < VISE.flip ? VISE.small : VISE.large
  const middle = (d / 2) * Math.SQRT2 - deep
  return { deep, middle, top: middle + d / 2, touch: (d / 2) * Math.SQRT1_2 }
}
/** Dessus du bloc. */
export const BLOCK_TOP = PANEL + THIN
interface VisePart { what: string; from: P3; to: P3 }
const box = (what: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): VisePart => ({ what, from: [VISE.x + x0, y0, z0], to: [VISE.x + x1, y1, z1] })
export const viseParts = (d = 8) => {
  const { long, mid, left, right, deep, lip, rest } = VISE
  const [a, b] = [mid - long / 2, mid + long / 2]
  const over = BLOCK_TOP + seat(d).top
  return {
    // l'avancée porte le talon ; de chaque côté d'elle, la place des serre-joints
    base: box('Cale-tige, semelle', -left, right, 0, PANEL, -deep, BATTEN.thin),
    lip: box('Cale-tige, talon', -lip / 2, lip / 2, -BATTEN.tall, 0, 0, BATTEN.thin),
    block: box('Cale-tige, bloc', -TALL / 2, TALL / 2, PANEL, BLOCK_TOP, a, b),
    jaw: box('Cale-tige, mâchoire', -BATTEN.tall / 2, BATTEN.tall / 2, over, over + BATTEN.thin, a, b),
    foot: box('Cale-tige, dessous de l’appui', rest - TALL / 2, rest + TALL / 2, 0, PANEL, mid - 50, mid + 50),
    rest: box('Cale-tige, appui', rest - TALL / 2, rest + TALL / 2, PANEL, BLOCK_TOP, mid - 50, mid + 50),
  }
}
/** À couper : deux bouts de chevron, deux lambourdes, deux bouts de MDF. */
export const viseSticks = [{ name: 'Cale-tige, bloc', length: VISE.long, mark: 'T1' }, { name: 'Cale-tige, appui', length: 100, mark: 'T2' }]
export const viseBattens = (): VisePart[] => { const { jaw, lip } = viseParts(); return [jaw, lip] }
export const viseBoards = () => [{ name: 'Cale-tige, semelle', long: VISE.deep + BATTEN.thin, wide: VISE.left + VISE.right }, { name: 'Cale-tige, dessous de l’appui', long: 100, wide: TALL }]
