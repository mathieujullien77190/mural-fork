/** Outils de l'utilisateur dans leur boîte, empilées en deux piles sur l'étage sous la perceuse à colonne, à sa demande : de simples boîtes, leur nom et leur dessin devant. Ni sa perceuse, ni sa visseuse, ni leurs batteries, ni son niveau laser : elles restent sous la main, accrochées au fond (`boxes.ts`). */
import type { Layout, P3 } from './layout.ts'

/** `size` : largeur, hauteur, profondeur ; `picture` : son dessin ; `metal` : sa mallette en aluminium, pas une boîte ; `turned` : mallette tournée d'un quart de tour, la poignée à droite ; `at` : son coin de devant, à gauche, en bas, depuis celui de l'étage : vers la droite, vers le haut, vers le fond ; `place` : la même, en mots ; `source` : d'où vient sa taille. */
export interface Tool { id: string; name: string; text: string; color: number; picture: 'delta' | 'ronde' | 'agrafeuse' | 'manuelle' | 'sabre' | 'affleureuse' | 'visseuse'; metal?: boolean; turned?: boolean; size: P3; at: P3; place: string; source: string }
export const TOOLS: Tool[] = [
  // pile de gauche : les deux mallettes, l'affleureuse dessus, puis les agrafeuses. Celle de la visseuse est supposée pareille à celle de l'affleureuse
  { id: 'aeg', name: 'Visseuse', text: 'AEG 12 V', color: 0xb9bec3, picture: 'visseuse', metal: true, turned: true, size: [330, 152, 455], at: [4, 0, 0], place: 'À gauche, en bas', source: 'Supposée pareille à celle de l’affleureuse' },
  // la même que celle de la table d'affleureuse, pour le travail à la main
  { id: 'affleureuse', name: 'Affleureuse', text: 'Metabo FM 500-6', color: 0xb9bec3, picture: 'affleureuse', metal: true, turned: true, size: [330, 152, 455], at: [4, 152, 0], place: 'À gauche, sur la visseuse', source: 'Mallette Dexter, sur sa fiche Leroy Merlin, sans sa poignée' },
  { id: 'agrafeuse', name: 'Agrafeuse électrique', text: 'Dexter Power', color: 0x1f55a5, picture: 'agrafeuse', size: [200, 75, 280], at: [69, 304, 0], place: 'À gauche, sur les mallettes', source: 'Emballage, sur la fiche Leroy Merlin : 27,5 × 19,5 × 7 cm' },
  { id: 'manuelle', name: 'Agrafeuse manuelle', text: 'Dexter', color: 0x6b7278, picture: 'manuelle', size: [200, 75, 200], at: [69, 304, 290], place: 'À gauche, derrière l’autre agrafeuse', source: 'Estimée, sans fiche' },
  // pile de droite, après la poignée des mallettes : la scie sabre couchée porte sur la delta
  { id: 'excentrique', name: 'Ponceuse ronde', text: 'DeWalt DWE6423', color: 0xe0a800, picture: 'ronde', size: [260, 190, 160], at: [394, 0, 0], place: 'À droite, en bas, debout', source: 'Emballage, sur la fiche Leroy Merlin : 25,9 × 18,8 × 16 cm' },
  { id: 'delta', name: 'Ponceuse delta', text: 'Metabo DSE 280', color: 0x1f5a43, picture: 'delta', size: [300, 200, 300], at: [374, 0, 170], place: 'À droite, derrière la ronde', source: 'Taille annoncée par Amazon, à vérifier' },
  { id: 'sabre', name: 'Scie sabre', text: 'Evolution R230RCP', color: 0xd9601a, picture: 'sabre', size: [200, 140, 530], at: [424, 200, 0], place: 'À droite, couchée sur les ponceuses', source: 'Longueur chez Screwfix : 516 mm ; le reste estimé' },
]
/** Ce qui va dans chaque bac, de gauche à droite : son nom, écrit devant, et le détail ; `null` : vide pour l'instant. Pas de serre-joints : ils y rentreraient mal, l'utilisateur ne les veut nulle part pour le moment. Peinture dans un grand, colles dans le petit, à sa demande : il a beaucoup de peinture. */
export const BIN_USES: ({ name: string; what: string } | null)[] = [
  { name: 'Outils à main', what: 'tournevis, ciseaux à bois, spatules, brosse, pieds-de-biche' },
  { name: 'Peinture', what: 'pots, pinceaux et rouleaux' },
  { name: 'Colles et mastics', what: 'cartouches couchées et pistolet, colle à bois, huiles' },
]
/** Du bord des tables aux boîtes. */
export const TOOL_FRONT = 30
export const toolBoxes = (l: Layout): { tool: Tool; from: P3; to: P3 }[] => TOOLS.map((tool) => {
  const [w, h, d] = tool.size
  const [x, y, z] = [l.rack.shelf.from[0] + tool.at[0], l.rack.shelf.to[1] + tool.at[1], -TOOL_FRONT - tool.at[2]]
  return { tool, from: [x, y, z - d], to: [x + w, y + h, z] }
})
export const toolTable = (): string => ['| Boîte | Largeur × profondeur × hauteur | Place | D’où vient sa taille |', '|---|---|---|---|', ...TOOLS.map((t) => `| ${t.name} (${t.text}) | ${t.size[0]} × ${t.size[2]} × ${t.size[1]} mm | ${t.place} | ${t.source} |`)].join('\n')
