/** Outils de l'utilisateur rangés dans leur boîte sur les deux étages sous la perceuse à colonne, à sa demande : de simples boîtes, leur nom et leur dessin devant. Ni sa perceuse, ni sa visseuse, ni leurs batteries, ni son niveau laser : elles restent sous la main, accrochées au fond (`boxes.ts`). */
import type { Layout, P3 } from './layout.ts'

/** `size` : largeur, hauteur, profondeur ; `picture` : son dessin ; `floor` : étage, 0 en bas ; `source` : d'où vient sa taille. */
export interface Tool { id: string; name: string; text: string; color: number; picture: 'delta' | 'ronde' | 'agrafeuse' | 'manuelle' | 'sabre'; size: P3; floor: 0 | 1; source: string }
export const TOOLS: Tool[] = [
  { id: 'delta', name: 'Ponceuse delta', text: 'Metabo DSE 280', color: 0x1f5a43, picture: 'delta', size: [300, 200, 300], floor: 1, source: 'Taille annoncée par Amazon, à vérifier' },
  { id: 'excentrique', name: 'Ponceuse ronde', text: 'DeWalt DWE6423', color: 0xe0a800, picture: 'ronde', size: [260, 160, 190], floor: 1, source: 'Emballage, sur la fiche Leroy Merlin : 25,9 × 18,8 × 16 cm' },
  { id: 'agrafeuse', name: 'Agrafeuse électrique', text: 'Dexter Power', color: 0x1f55a5, picture: 'agrafeuse', size: [200, 75, 280], floor: 0, source: 'Emballage, sur la fiche Leroy Merlin : 27,5 × 19,5 × 7 cm' },
  { id: 'manuelle', name: 'Agrafeuse manuelle', text: 'Dexter', color: 0x6b7278, picture: 'manuelle', size: [200, 75, 200], floor: 0, source: 'Estimée, sans fiche' },
  // dans la profondeur : elle fait 516 mm de long, sans sa lame
  { id: 'sabre', name: 'Scie sabre', text: 'Evolution R230RCP', color: 0xd9601a, picture: 'sabre', size: [140, 200, 530], floor: 0, source: 'Longueur chez Screwfix : 516 mm ; le reste estimé' },
]
/** `gap` : entre deux boîtes ; `front` : du bord des tables à elles. */
export const ROW = { gap: 60, front: 30 }
/** Chaque boîte à sa place, de gauche à droite sur son étage. */
export const toolBoxes = (l: Layout): { tool: Tool; from: P3; to: P3 }[] => {
  const out: { tool: Tool; from: P3; to: P3 }[] = []
  for (const floor of [0, 1] as const) {
    const deck = l.rack.shelves[floor]
    const row = TOOLS.filter((t) => t.floor === floor)
    let x = (deck.from[0] + deck.to[0] - row.reduce((n, t) => n + t.size[0], ROW.gap * (row.length - 1))) / 2
    for (const tool of row) {
      const [w, h, d] = tool.size
      out.push({ tool, from: [x, deck.to[1], -ROW.front - d], to: [x + w, deck.to[1] + h, -ROW.front] })
      x += w + ROW.gap
    }
  }
  return out
}
export const toolTable = (): string => ['| Boîte | Largeur × profondeur × hauteur | Étage | D’où vient sa taille |', '|---|---|---|---|', ...TOOLS.map((t) => `| ${t.name} (${t.text}) | ${t.size[0]} × ${t.size[2]} × ${t.size[1]} mm | ${t.floor ? 'Haut' : 'Bas'} | ${t.source} |`)].join('\n')
