import * as THREE from 'three'

/** Matières des modules : la clé est la partie droite du nom « module|matière » des objets de `modules.glb` (voir `courroies/scripts/cad/modules.py`). */
const TABLE: Record<string, THREE.MeshPhysicalMaterialParameters> = {
  acier: { color: 0xc3c6ca, metalness: 1, roughness: 0.28 },
  'acier-brosse': { color: 0xd8d8d4, metalness: 1, roughness: 0.38 },
  /** Visserie zinguée, mate : pas de reflets, ses arêtes et ses filets se lisent. */
  visserie: { color: 0x9b9fa4, metalness: 0.1, roughness: 0.75 },
  alu: { color: 0xdadde0, metalness: 1, roughness: 0.22 },
  or: { color: 0xe3b04b, metalness: 1, roughness: 0.25 },
  laiton: { color: 0xcfa650, metalness: 1, roughness: 0.3 },
  cuivre: { color: 0xc07a45, metalness: 1, roughness: 0.32 },
  'pcb-noir': { color: 0x0d0e11, metalness: 0, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 },
  'pcb-bleu': { color: 0x0a3f8f, metalness: 0, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3 },
  'pcb-vert': { color: 0x0b5230, metalness: 0, roughness: 0.45 },
  'plastique-noir': { color: 0x18191b, metalness: 0, roughness: 0.55 },
  'plastique-blanc': { color: 0xefede4, metalness: 0, roughness: 0.5 },
  'plastique-rouge': { color: 0xc21d2b, metalness: 0, roughness: 0.42 },
  'plastique-vert': { color: 0x159447, metalness: 0, roughness: 0.45 },
  'noir-moteur': { color: 0x141517, metalness: 0.35, roughness: 0.42 },
  etiquette: { color: 0xf2f1ec, metalness: 0, roughness: 0.6 },
  violet: { color: 0x9c1484, metalness: 0, roughness: 0.4 },
  'fil-orange': { color: 0xee7d10, metalness: 0, roughness: 0.5 },
  'fil-rouge': { color: 0xcf1f1f, metalness: 0, roughness: 0.5 },
  'fil-vert': { color: 0x1f9a4b, metalness: 0, roughness: 0.5 },
  'fil-jaune': { color: 0xe8c21a, metalness: 0, roughness: 0.5 },
  'fil-bleu': { color: 0x1f5fd0, metalness: 0, roughness: 0.5 },
  'fil-brun': { color: 0x5b3219, metalness: 0, roughness: 0.5 },
  verre: { color: 0x030405, metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 },
  'rouge-translucide': { color: 0xe01818, metalness: 0, roughness: 0.15, transparent: true, opacity: 0.75, depthWrite: false },
  'servo-coque': { color: 0x33261f, metalness: 0, roughness: 0.16, clearcoat: 0.6, transparent: true, opacity: 0.6, depthWrite: false },
  'dissipateur': { color: 0x1c49c8, metalness: 0.75, roughness: 0.35 },
}

const cache = new Map<string, THREE.MeshPhysicalMaterial>()
export const material = (name: string): THREE.MeshPhysicalMaterial => {
  let m = cache.get(name)
  if (!m) {
    m = new THREE.MeshPhysicalMaterial(TABLE[name] ?? TABLE.acier)
    cache.set(name, m)
  }
  return m
}

/** Texture dessinée dans un canevas de w × h pixels. */
export const canvasTexture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, color = true): THREE.CanvasTexture => {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  const c = el.getContext('2d')
  if (!c) throw new Error('canevas 2D indisponible')
  draw(c)
  const t = new THREE.CanvasTexture(el)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Largeur (mm) couverte par la texture du bois. */
const GRAIN = 120

/** Contreplaqué de 3 mm : faces au fil horizontal, tranche unie, bordée d'un trait sombre qui sépare les couches. */
export const woodMaterials = (): { face: THREE.MeshStandardMaterial; edge: THREE.MeshStandardMaterial } => {
  // tirage fixe : le bois est le même à chaque ouverture
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const lines = Array.from({ length: 420 }, () => ({ y: rnd() * 1024, a: 2 + rnd() * 9, p: rnd() * 6.28, k: 1 + Math.floor(rnd() * 2), w: 0.6 + rnd() * 2.2, o: 0.04 + rnd() * 0.13, dark: rnd() < 0.72 }))
  const grain = (c: CanvasRenderingContext2D, base: string, dark: string, light: string) => {
    c.fillStyle = base
    c.fillRect(0, 0, 1024, 1024)
    for (const l of lines) {
      c.strokeStyle = l.dark ? dark : light
      c.globalAlpha = l.o
      c.lineWidth = l.w
      c.beginPath()
      // sinusoïde à nombre entier de périodes : la texture se raccorde à gauche et à droite
      for (let x = 0; x <= 1024; x += 16) c.lineTo(x, l.y + l.a * Math.sin((x / 1024) * 6.2832 * l.k + l.p))
      c.stroke()
    }
    c.globalAlpha = 1
  }
  const repeat = (t: THREE.Texture, u: number, v: number) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(u, v)
    return t
  }
  const map = repeat(canvasTexture(1024, 1024, (c) => grain(c, '#dcbd8d', '#8a5a2b', '#f3dfb8')), 1 / GRAIN, 1 / GRAIN)
  const bumpMap = repeat(canvasTexture(1024, 1024, (c) => grain(c, '#808080', '#202020', '#e0e0e0'), false), 1 / GRAIN, 1 / GRAIN)
  const plies = repeat(
    canvasTexture(8, 96, (c) => {
      c.fillStyle = '#3a2413'
      c.fillRect(0, 0, 8, 96)
      c.fillStyle = '#a9743f'
      c.fillRect(0, 5, 8, 86)
    }),
    1 / 24,
    1 / 3,
  )
  // ExtrudeGeometry donne v = 1 - profondeur : ce décalage met les bords de l'image sur les faces de la planche
  plies.offset.y = -1 / 3
  return {
    face: new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.6, roughness: 0.78, metalness: 0 }),
    // les parois des trous sortent d'ExtrudeGeometry tournées vers le bois : double face
    edge: new THREE.MeshStandardMaterial({ map: plies, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
  }
}
