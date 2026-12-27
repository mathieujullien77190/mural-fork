/** Ce qui se montre, se cache et s'éclate dans la vue 3D. */
export interface Part {
  id: string
  label: string
  info: string
  kind: 'module' | 'wood'
  /** Déplacement à 100 % d'éclaté (mm, vers l'extérieur du mur). */
  lift: number
  /** Objets de `modules.glb` (partie gauche de leur nom) ou catégories de pièces. */
  from: string[]
}

export const PARTS: Part[] = [
  { id: 'motors', label: 'Moteurs NEMA 17', info: 'Deux moteurs plats, 1 A, 17 Ncm. Ils enroulent les courroies.', kind: 'module', lift: 150, from: ['moteur-gauche', 'moteur-droit'] },
  { id: 'pulleys', label: 'Poulies GT2 16 dents', info: 'Trou de 5 mm, courroie de 6 mm, moyeu de 13 mm serré sur l’axe par deux petites vis sans tête. Les dents vont en face du roulement, le moyeu côté moteur.', kind: 'module', lift: 110, from: ['poulie-gauche', 'poulie-droit'] },
  { id: 'bearings', label: 'Roulements 623ZZ', info: '3 × 10 × 4 mm. Ils plaquent la courroie sur la poulie.', kind: 'module', lift: 95, from: ['roulement-gauche', 'roulement-droit'] },
  { id: 'belts', label: 'Courroies GT2', info: 'Pas de 2 mm, 6 mm de large, montrées entières : 5 m chacune. Le bout tendu entre dans la boucle en bois, qui s’accroche au clou. Le reste pend de chaque côté, comme sur le mur ; le rouleau du bout n’est là que pour montrer toute la longueur.', kind: 'module', lift: 105, from: [] },
  { id: 'board', label: 'Carte MKS-DLC32', info: 'Contrôleur ESP32, version 2.1, avec sa carte micro SD. Alimentation 12-24 V.', kind: 'module', lift: 40, from: ['carte'] },
  { id: 'drivers', label: 'Pilotes TMC2209', info: 'En X (moteur gauche) et en Z (moteur droit) ; Y reste vide. Forme redessinée aux cotes courantes, à vérifier sur les tiens.', kind: 'module', lift: 70, from: [] },
  { id: 'screen', label: 'Écran OLED 0,91"', info: '128 × 32 points. Posé sur le capot, dans son cadre, sous une bride tenue par 2 vis. 4 fils Dupont, sans soudure, vont à la prise I2C de la carte.', kind: 'module', lift: 190, from: ['ecran'] },
  { id: 'servo', label: 'Servo MG90S', info: 'Il lève et baisse le feutre avec le pignon et la crémaillère.', kind: 'module', lift: 45, from: ['servo'] },
  { id: 'marker', label: 'Feutre et vis à main', info: 'Feutre de forme approchée : sert à juger la place. La vis à main M3 × 12, en haut du tube, le serre.', kind: 'module', lift: 190, from: [] },
  { id: 'wires', label: 'Fils', info: '', kind: 'module', lift: 0, from: [] },
  { id: 'screws', label: 'Vis M3', info: '', kind: 'module', lift: 0, from: [] },
  { id: 'w-base', label: 'Fond', info: '', kind: 'wood', lift: 0, from: ['Fond'] },
  { id: 'w-cover', label: 'Capot', info: '', kind: 'wood', lift: 190, from: ['Capot'] },
  { id: 'w-screen', label: 'Cadre et bride de l’écran', info: '', kind: 'wood', lift: 190, from: [] },
  { id: 'w-motor', label: 'Plaque des moteurs', info: '', kind: 'wood', lift: 75, from: ['Porte-moteur'] },
  { id: 'w-pen', label: 'Tube du stylo et crémaillère', info: '', kind: 'wood', lift: 110, from: ['Stylo'] },
  { id: 'w-servo', label: 'Support du servo et pignon', info: '', kind: 'wood', lift: 25, from: ['Servo', 'Pignon'] },
  { id: 'w-extra', label: 'Cale et boucles de courroie', info: '', kind: 'wood', lift: 0, from: ['Accessoires'] },
]
