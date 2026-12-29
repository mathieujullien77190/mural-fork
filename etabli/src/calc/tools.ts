/** Outils de l'utilisateur rangés dans leur boîte sur les deux étages sous la perceuse à colonne, à sa demande : de simples boîtes, leur nom et leur dessin devant. Ni sa perceuse, ni sa visseuse, ni leurs batteries, ni son niveau laser : elles restent sous la main, accrochées au fond (`boxes.ts`). */
import type { Layout, P3 } from './layout.ts'

/** `size` : largeur, hauteur, profondeur ; `picture` : son dessin ; `metal` : sa mallette en aluminium, pas une boîte ; `on` : posé sur cet autre ; `floor` : étage, 0 en bas ; `source` : d'où vient sa taille. */
export interface Tool { id: string; name: string; text: string; color: number; picture: 'delta' | 'ronde' | 'agrafeuse' | 'manuelle' | 'sabre' | 'affleureuse' | 'visseuse'; metal?: boolean; on?: string; size: P3; floor: 0 | 1; source: string }
export const TOOLS: Tool[] = [
  // sa deuxième mallette en métal, supposée pareille à celle de l'affleureuse : la visseuse, son chargeur et ses batteries, avec les autres boîtes, à sa demande
  { id: 'aeg', name: 'Visseuse', text: 'AEG 12 V', color: 0xb9bec3, picture: 'visseuse', metal: true, size: [455, 152, 330], floor: 1, source: 'Supposée pareille à celle de l’affleureuse' },
  { id: 'excentrique', name: 'Ponceuse ronde', text: 'DeWalt DWE6423', color: 0xe0a800, picture: 'ronde', size: [190, 160, 260], floor: 1, source: 'Emballage, sur la fiche Leroy Merlin : 25,9 × 18,8 × 16 cm' },
  // la même que celle de la table d'affleureuse, pour le travail à la main ; à plat, les deux agrafeuses dessus
  { id: 'affleureuse', name: 'Affleureuse', text: 'Metabo FM 500-6', color: 0xb9bec3, picture: 'affleureuse', metal: true, size: [455, 152, 330], floor: 0, source: 'Mallette Dexter, sur sa fiche Leroy Merlin, sans sa poignée' },
  { id: 'agrafeuse', name: 'Agrafeuse électrique', text: 'Dexter Power', color: 0x1f55a5, picture: 'agrafeuse', on: 'affleureuse', size: [200, 75, 280], floor: 0, source: 'Emballage, sur la fiche Leroy Merlin : 27,5 × 19,5 × 7 cm' },
  { id: 'manuelle', name: 'Agrafeuse manuelle', text: 'Dexter', color: 0x6b7278, picture: 'manuelle', on: 'affleureuse', size: [200, 75, 200], floor: 0, source: 'Estimée, sans fiche' },
  // dans la profondeur : elle fait 516 mm de long, sans sa lame
  { id: 'sabre', name: 'Scie sabre', text: 'Evolution R230RCP', color: 0xd9601a, picture: 'sabre', size: [140, 200, 530], floor: 0, source: 'Longueur chez Screwfix : 516 mm ; le reste estimé' },
]
/** Sa ponceuse delta : elle n'entre plus sous la perceuse avec la mallette de l'AEG ; dans le bac sous la scie. */
export const IN_BIN: Tool = { id: 'delta', name: 'Ponceuse delta', text: 'Metabo DSE 280', color: 0x1f5a43, picture: 'delta', size: [300, 200, 300], floor: 1, source: 'Taille annoncée par Amazon, à vérifier' }
/** Ce qui va dans chaque bac, de gauche à droite : son nom, écrit devant, et le détail ; `null` : vide pour l'instant. Pas de serre-joints : ils y rentreraient mal, l'utilisateur ne les veut nulle part pour le moment. */
export const BIN_USES: ({ name: string; what: string } | null)[] = [
  { name: 'Outils à main', what: 'pinces, tournevis, clés, ciseaux à bois, spatules, brosse, pieds-de-biche' },
  { name: 'Colles et mastics', what: 'cartouches et pistolet, colle à bois, huiles' },
  { name: 'Ponceuse delta', what: 'la ponceuse Metabo dans sa boîte' },
  null,
]
/** `gap` : entre deux boîtes ; `tight` : entre deux boîtes posées sur une autre ; `front` : du bord des tables à elles. */
export const ROW = { gap: 30, tight: 20, front: 30 }
/** Chaque boîte à sa place, de gauche à droite sur son étage. */
export const toolBoxes = (l: Layout): { tool: Tool; from: P3; to: P3 }[] => {
  const out: { tool: Tool; from: P3; to: P3 }[] = []
  for (const floor of [0, 1] as const) {
    const deck = l.rack.shelves[floor]
    const row = TOOLS.filter((t) => t.floor === floor && !t.on)
    let x = (deck.from[0] + deck.to[0] - row.reduce((n, t) => n + t.size[0], ROW.gap * (row.length - 1))) / 2
    for (const tool of row) {
      const [w, h, d] = tool.size
      out.push({ tool, from: [x, deck.to[1], -ROW.front - d], to: [x + w, deck.to[1] + h, -ROW.front] })
      const above = TOOLS.filter((t) => t.on === tool.id)
      let left = x + (w - above.reduce((n, t) => n + t.size[0], ROW.tight * (above.length - 1))) / 2
      for (const t of above) {
        out.push({ tool: t, from: [left, deck.to[1] + h, -ROW.front - t.size[2]], to: [left + t.size[0], deck.to[1] + h + t.size[1], -ROW.front] })
        left += t.size[0] + ROW.tight
      }
      x += w + ROW.gap
    }
  }
  return out
}
export const toolTable = (): string => ['| Boîte | Largeur × profondeur × hauteur | Place | D’où vient sa taille |', '|---|---|---|---|', ...[...TOOLS, IN_BIN].map((t) => `| ${t.name} (${t.text}) | ${t.size[0]} × ${t.size[2]} × ${t.size[1]} mm | ${t === IN_BIN ? 'Bac sous la scie' : t.floor ? 'Haut' : 'Bas'}${t.on ? ', sur la mallette' : ''} | ${t.source} |`)].join('\n')
