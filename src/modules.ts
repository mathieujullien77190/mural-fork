import * as THREE from 'three'
import { NUT } from './calc/screws.ts'
import { CABLE_END, STRAIGHT } from './calc/wires.ts'
import { canvasTexture, material } from './materials.ts'

// Ce que la CAO d'origine n'a pas : pilotes de moteurs, feutre, sérigraphies. Repère du modèle, en mm (y = hauteur depuis le mur).

const box = (w: number, h: number, d: number, x: number, y: number, z: number, matter: string | THREE.Material): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof matter === 'string' ? material(matter) : matter)
  m.position.set(x, y + h / 2, z)
  return m
}
const cylinder = (r0: number, r1: number, h: number, x: number, y: number, z: number, m: THREE.Material): THREE.Mesh => {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 48), m)
  c.position.set(x, y + h / 2, z)
  return c
}
/** Impression posée à plat (w × d mm, lisible connecteurs vers soi), 10 pixels par mm. */
const print = (w: number, d: number, x: number, y: number, z: number, draw: (c: CanvasRenderingContext2D) => void, extra: THREE.MeshStandardMaterialParameters = {}): THREE.Mesh => {
  const map = canvasTexture(w * 10, d * 10, (c) => {
    c.scale(10, 10)
    draw(c)
  })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra }))
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  m.userData.print = true
  return m
}
const text = (c: CanvasRenderingContext2D, s: string, x: number, y: number, h: number, color = '#e9e9e4', weight = 600) => {
  c.fillStyle = color
  c.font = `${weight} ${h}px system-ui, sans-serif`
  c.fillText(s, x, y)
}

/** Sérigraphie de la carte (origine : coin haut gauche de la carte). */
export const boardPrint = (): THREE.Mesh =>
  print(90, 70, 0, 7.62, 30.8, (c) => {
    for (const [x, y] of [[4, 4], [86, 4], [4, 66], [86, 66]]) {
      c.strokeStyle = '#d2a24a'
      c.lineWidth = 1.1
      c.beginPath()
      c.arc(x, y, 2.4, 0, 7)
      c.stroke()
    }
    text(c, 'Makerbase', 33, 33.5, 2.6)
    text(c, 'MKS DLC32 V2.1', 33, 36.4, 2.6)
    text(c, 'POWER', 25.2, 46.5, 1.7)
    text(c, '12-24V', 25.2, 48.6, 1.7)
    text(c, 'USB', 44, 60, 1.7)
    text(c, 'TF', 70, 60, 1.7)
    // noms des prises, place du plan officiel de la carte
    for (const [s, x, y] of [['X-Motor', 11.1, 1.6], ['Y1-Motor', 24.1, 1.6], ['Y2-Motor', 37.6, 1.6], ['Z-Motor', 51.8, 1.6], ['+12/24V-', 62.4, 1.6], ['S-TTL-V', 72.6, 1.6], ['I2C', 59.6, 20.8], ['Probe', 64.6, 20.8], ['Z', 73, 20.8], ['Y', 78, 20.8], ['X', 82.2, 20.8]] as const) text(c, s, x, y, 1.4)
    c.save()
    c.rotate(-Math.PI / 2)
    for (const [s, x, y] of [['3V3', 60, 11.3], ['G', 60, 13], ['SDA', 60, 16.3], ['SCL', 60, 19.2], ['5V', 64.8, 12.2], ['G', 64.8, 14.2], ['S', 64.8, 16.6]] as const) text(c, s, -y, x, 1.1)
    c.restore()
    // petits composants : résistances et condensateurs
    for (let i = 0; i < 46; i++) {
      const x = 22 + ((i * 7.3) % 46)
      const y = 38 + ((i * 3.7) % 15)
      if (x > 32 && x < 43 && y > 38 && y < 48) continue
      c.fillStyle = '#b9bcc0'
      c.fillRect(x, y, 1.6, 0.8)
      c.fillStyle = i % 3 ? '#1d1d1f' : '#a98a5c'
      c.fillRect(x + 0.35, y, 0.9, 0.8)
    }
  })

/** Affichage de l'écran (zone active de 22,4 × 5,6 mm). */
/** L'écran est posé sur la face du capot : 5,9 mm plus haut que dans la CAO d'origine, où il est dessous. */
export const SCREEN_LIFT = 5.9
export const screenPrint = (): THREE.Mesh => {
  const m = print(22.4, 5.6, 0.2, 32.62 + SCREEN_LIFT, 9.4, (c) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, 22.4, 5.6)
    text(c, 'Mural', 0.8, 2.3, 2, '#eaf6ff', 700)
    text(c, '192.168.1.42', 0.8, 4.7, 1.7, '#eaf6ff', 500)
    c.fillStyle = '#eaf6ff'
    for (let i = 0; i < 4; i++) c.fillRect(18.6 + i * 0.8, 2.3 - 0.45 * (i + 1), 0.5, 0.45 * (i + 1))
  })
  const mat = m.material as THREE.MeshStandardMaterial
  mat.emissive.set(0xffffff)
  mat.emissiveMap = mat.map
  mat.emissiveIntensity = 1.4
  return m
}

/** Étiquette sur le dos d'un moteur (centre x). */
export const motorPrint = (x: number): THREE.Mesh =>
  print(18, 9, x, 77.36, -30, (c) => {
    text(c, 'NEMA 17', 1.5, 4, 3, '#d8d8d4', 700)
    text(c, '1 A   17 Ncm', 1.5, 7.2, 2, '#d8d8d4', 500)
  })

/** Pilote TMC2209 enfiché dans ses deux supports : circuit, broches, dissipateur. Cotes courantes de ces modules (15,3 × 20,4 mm). `x0` : bord gauche du support de gauche. */
export const driver = (x0: number): THREE.Group => {
  const g = new THREE.Group()
  const cx = x0 + 7.65
  const cz = 14.6
  const y = 15.6 // dessus des supports
  g.add(box(15.3, 1.6, 20.4, cx, y + 2.5, cz, 'pcb-noir'))
  const pin = new THREE.BoxGeometry(0.64, 9.6, 0.64)
  for (const s of [-1, 1]) {
    g.add(box(2.5, 2.5, 20.4, cx + s * 6.35, y, cz, 'plastique-noir'))
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Mesh(pin, material('or'))
      p.position.set(cx + s * 6.35, y + 0.4, cz - 8.89 + i * 2.54)
      g.add(p)
    }
  }
  const top = y + 4.1
  g.add(print(15.3, 20.4, cx, top + 0.02, cz, (c) => text(c, 'TMC2209', 3.6, 19.4, 1.8)))
  // dissipateur bas de `docs/achats.md` : 9 × 9 × 5 mm, cinq ailettes
  g.add(box(9, 1.3, 9, cx, top, cz - 1, 'plastique-noir'))
  for (let i = 0; i < 5; i++) g.add(box(1, 3.7, 9, cx - 4 + i * 2, top + 1.3, cz - 1, 'plastique-noir'))
  return g
}

/** Feutre large, pointe sur le mur : diamètre pris égal à l'alésage du tube, longueur approchée. */
export const marker = (): THREE.Group => {
  const g = new THREE.Group()
  const [x, z] = [0, -42.72]
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f3ef, roughness: 0.32, clearcoat: 0.4 })
  const black = new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.38, clearcoat: 0.4 })
  const felt = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.95 })
  g.add(cylinder(0.8, 2.6, 5, x, 0, z, felt), cylinder(4.2, 4.2, 9, x, 5, z, white), cylinder(4.2, 8.2, 6, x, 14, z, white), cylinder(8.2, 8.2, 84, x, 20, z, white))
  g.add(cylinder(8.25, 8.25, 2, x, 62, z, black), cylinder(8.25, 8.25, 2, x, 92, z, black), cylinder(8.2, 7.2, 10, x, 104, z, black), thumbScrew(x, 46.5, z - 8.2))
  return g
}

/** Vis à main M3 × 12, serrée : pointe en (x, y, z) contre le feutre, tête vers le haut du robot (-z). Tête de 13 × 8 mm sur un épaulement de 10 × 2 mm, cotes du modèle retenu dans `docs/achats.md`. */
const thumbScrew = (x: number, y: number, z: number): THREE.Group => {
  const g = new THREE.Group()
  const knob = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.7 })
  const shank = new THREE.Mesh(thread(12), material('acier'))
  shank.position.y = 12
  g.add(shank, cylinder(5, 5, 2, 0, 12, 0, knob), cylinder(6.1, 6.1, 8, 0, 14, 0, knob))
  // écrou M3 dans le bossage du tube
  const inner = nut()
  inner.position.y = 3.6
  g.add(inner)
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10
    g.add(cylinder(0.7, 0.7, 8, 5.8 * Math.cos(a), 14, 5.8 * Math.sin(a), knob))
  }
  g.rotation.x = -Math.PI / 2
  g.position.set(x, y, z)
  g.name = 'vis-a-main'
  return g
}

export const RUBBER = new THREE.MeshStandardMaterial({ color: 0x232527, roughness: 0.7, side: THREE.DoubleSide })

/** Profil GT2 sur un pas de 2 mm : [place, côté denté], en mm depuis la ligne moyenne. Dos à 0,7 : 1,38 mm d'épaisseur en tout, dents arrondies de 0,75 mm, comme sur le dessin du vendeur. */
const TOOTH = [[0.35, -0.07], [0.46, 0.3], [0.7, 0.58], [1, 0.68], [1.3, 0.58], [1.54, 0.3], [1.65, -0.07]] as const
const BACK = -0.7
/** Sommets par morceau de courroie, dans l'ordre de la longueur : `beltVertices` coupe à une longueur donnée. */
const PIECE = 24
export const beltVertices = (length: number): number => Math.max(1, Math.round((length / 2) * TOOTH.length)) * PIECE

/** Courroie GT2 crantée de 6 mm de large (y = 0 à 6) qui suit la ligne moyenne (x, z) ; dents du côté (-dz, dx). `phase` : longueur de courroie déjà passée avant le début de la ligne. */
export const beltStrip = (line: [number, number][], phase = 0): THREE.BufferGeometry => {
  phase %= 2
  const normals = line.map((_, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
    const n = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [-(b[1] - a[1]) / n, (b[0] - a[0]) / n]
  })
  const at = [0]
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  const total = at[at.length - 1]
  const count = Math.round(Math.ceil((total + phase) / 2 - 1e-6) * TOOTH.length)
  /** Coupe n° k : place, normale, hauteur côté denté. */
  let seg = 1
  const cuts = Array.from({ length: count + 1 }, (_, k) => {
    const [u, h] = TOOTH[k % TOOTH.length]
    const d = k === count ? total : k ? Math.max(0, Math.min(total, 2 * Math.floor(k / TOOTH.length) + u - phase)) : 0
    while (seg < line.length - 1 && at[seg] < d) seg++
    const t = (d - at[seg - 1]) / (at[seg] - at[seg - 1])
    const mix = (a: number[], b: number[]) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    return { p: mix(line[seg - 1], line[seg]), n: mix(normals[seg - 1], normals[seg]), h }
  })
  const pos = new Float32Array(count * PIECE * 3)
  const nor = new Float32Array(count * PIECE * 3)
  let o = 0
  const quad = (a: number[], b: number[], c: number[], d: number[], na: number[], nb: number[]) => {
    for (const [v, n] of [[a, na], [b, nb], [c, nb], [a, na], [c, nb], [d, na]]) {
      pos.set(v, o)
      nor.set(n, o)
      o += 3
    }
  }
  const v = (c: (typeof cuts)[number], h: number, y: number) => [c.p[0] + c.n[0] * h, y, c.p[1] + c.n[1] * h]
  for (let k = 0; k < count; k++) {
    const [a, b] = [cuts[k], cuts[k + 1]]
    quad(v(a, BACK, 0), v(b, BACK, 0), v(b, BACK, 6), v(a, BACK, 6), [-a.n[0], 0, -a.n[1]], [-b.n[0], 0, -b.n[1]])
    const [f, g] = [v(a, a.h, 0), v(b, b.h, 0)]
    const len = Math.hypot(g[0] - f[0], g[2] - f[2]) || 1
    const flank = [-(g[2] - f[2]) / len, 0, (g[0] - f[0]) / len]
    quad(f, v(a, a.h, 6), v(b, b.h, 6), g, flank, flank)
    quad(v(a, BACK, 6), v(b, BACK, 6), v(b, b.h, 6), v(a, a.h, 6), [0, 1, 0], [0, 1, 0])
    quad(v(a, BACK, 0), v(a, a.h, 0), v(b, b.h, 0), v(b, BACK, 0), [0, -1, 0], [0, -1, 0])
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(nor, 3))
}

/** Longueur d'une courroie achetée (`docs/achats.md`). */
export const BELT_LENGTH = 5000
/** Hors simulation : bout tendu montré, et angle où il touche la poulie. */
export const BELT_STRAND = 110
export const BELT_START = -Math.PI / 4
/** De l'axe de la poulie à la sortie du guide, où la courroie tombe vers le bas en un virage de `BELT_BEND` mm. */
export const BELT_OUT = 29.75
export const BELT_BEND = 4

const polyLength = (line: [number, number][]) => line.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0)
/** Ligne moyenne (x, z) de la courroie de gauche : `strand` mm de brin tendu, tour de la poulie depuis l'angle `start` où ce brin la touche, passage entre elle et le roulement, puis dehors par le guide. `hang` : avec le bout libre qui tombe, comme sur le mur, jusqu'au rouleau. */
const beltLine = (start: number, strand: number, hang: boolean): [number, number][] => {
  const [cx, cz, r] = [-44.75, -42.72, 10.14926 / 2]
  const line: [number, number][] = strand > 0 ? [[cx + r * Math.cos(start) + strand * Math.sin(start), cz + r * Math.sin(start) - strand * Math.cos(start)]] : []
  for (let i = 0; i <= 24; i++) {
    const a = start + (Math.PI / 2 - start) * (i / 24)
    line.push([cx + r * Math.cos(a), cz + r * Math.sin(a)])
  }
  line.push([cx - BELT_OUT, cz + r])
  if (!hang) return line
  for (let i = 1; i <= 12; i++) {
    const a = -Math.PI / 2 - (i * Math.PI) / 24
    line.push([cx - BELT_OUT + BELT_BEND * Math.cos(a), cz + r + BELT_BEND + BELT_BEND * Math.sin(a)])
  }
  line.push([cx - BELT_OUT - BELT_BEND, CABLE_END[2] + STRAIGHT])
  return line
}
export const beltGeometry = (start: number, strand: number, hang = false, phase = 0): THREE.BufferGeometry => beltStrip(beltLine(start, strand, hang), phase).translate(0, 36.8, 0)
/** Reste de la courroie de gauche, enroulé à plat sous le robot, à la hauteur du câble USB-C. */
const beltRoll = (): THREE.BufferGeometry => {
  const before = beltLine(BELT_START, BELT_STRAND, true)
  const [x, z] = before[before.length - 1]
  const [outer, gap] = [58, 2.2]
  const line: [number, number][] = [[x, z]]
  let left = BELT_LENGTH - polyLength(before)
  for (let i = 1; left > 0; i++) {
    const rho = outer - (gap * i) / 72
    const a = (i * Math.PI) / 36
    const [p, q] = [line[line.length - 1], [x - outer + rho * Math.cos(a), z + rho * Math.sin(a)]]
    const d = Math.hypot(q[0] - p[0], q[1] - p[1])
    const f = Math.min(1, left / d)
    line.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f])
    left -= d
  }
  return beltStrip(line, polyLength(before)).translate(0, 36.8, 0)
}

/** Angle de la poulie gauche (la droite : l'opposé) pour que ses creux reçoivent les dents : la courroie, comptée depuis son bout, la touche à l'angle `start` après `length` mm. Un tour : 16 dents, 32 mm. */
export const pulleyTurn = (start: number, length: number): number => (length * Math.PI) / 16 - 1 / (10.14926 / 2) - start

/** Poulie GT2 de 16 dents, trou de 5 mm, comme sur la photo du vendeur : flasque côté mur, dents, puis moyeu de 13 mm avec deux vis sans tête M4 à angle droit. Axe en (0, 0), un creux vers +x. */
export const pulley = (): THREE.Group => {
  const g = new THREE.Group()
  const alu = material('alu')
  const [bore, rim, low, top] = [2.5, 6.5, 36, 43]
  /** Pièce tournée autour de l'axe : flancs à arêtes vives, coins cassés de `c` mm. */
  const turned = (y0: number, y1: number, c: number) => {
    const pts = [[bore, y0], [rim - c, y0], [rim, y0 + c], [rim, y1 - c], [rim - c, y1], [bore + c, y1], [bore, y1 - c], [bore, y0]]
    for (let i = 1; i < pts.length; i++) g.add(new THREE.Mesh(new THREE.LatheGeometry([V2(pts[i - 1][0], pts[i - 1][1]), V2(pts[i][0], pts[i][1])], 64), alu))
  }
  turned(35, low, 0.2)
  turned(top, 49, 0.4)
  // un creux arrondi par dent de courroie : [angle en degrés, rayon]
  const groove = [[-7, 4.85], [-6.4, 4.6], [-4, 4.3], [0, 4.2], [4, 4.3], [6.4, 4.6], [7, 4.85]]
  const teeth = new THREE.Shape(Array.from({ length: 16 }, (_, k) => groove.map(([a, r]) => {
    const b = THREE.MathUtils.degToRad(a + 22.5 * k)
    return V2(r * Math.cos(b), r * Math.sin(b))
  })).flat())
  teeth.holes.push(new THREE.Path().absarc(0, 0, bore, 0, 2 * Math.PI))
  g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(teeth, { depth: top - low, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2).translate(0, low, 0), alu))
  // vis sans tête noires, six pans creux de 2 mm
  const socket = new THREE.Shape().absarc(0, 0, 2, 0, 2 * Math.PI)
  socket.holes.push(new THREE.Path(Array.from({ length: 6 }, (_, i) => V2(1.155 * Math.cos((i * Math.PI) / 3), 1.155 * Math.sin((i * Math.PI) / 3)))))
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4]) {
    const s = new THREE.Group()
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9 }))
    bottom.position.z = 1.42
    s.add(new THREE.Mesh(new THREE.ExtrudeGeometry(socket, { depth: 1.5, bevelEnabled: false, curveSegments: 24 }), material('noir-moteur')), bottom)
    s.position.set(5.1 * Math.sin(a), 46, 5.1 * Math.cos(a))
    s.rotation.y = a
    g.add(s)
  }
  return g
}

/** Les deux courroies entières : 110 mm tendus à 45° ; de chaque côté, le reste pend puis s'enroule. */
export const belts = () => {
  const roll = beltRoll()
  const moving: THREE.Mesh[] = []
  const sides = [1, -1].map((mirror) => {
    const g = new THREE.Group()
    const near = new THREE.Mesh(new THREE.BufferGeometry(), RUBBER)
    moving.push(near)
    g.add(near, new THREE.Mesh(roll, RUBBER))
    g.scale.x = mirror
    return g
  })
  /** Déroule `out` mm de plus vers les clous. */
  const feed = (out: number) => {
    moving[0].geometry.dispose()
    const geo = beltGeometry(BELT_START, BELT_STRAND + out, true)
    for (const m of moving) m.geometry = geo
  }
  feed(0)
  return { sides, feed }
}

/** Écrou M3 : 5,5 mm sur plats, 2,4 mm d'épaisseur ; origine au centre du dessus, corps vers -y, un sommet vers +x. */
export const nut = (): THREE.Mesh => {
  const r = NUT.width / Math.sqrt(3)
  const hex = new THREE.Shape(Array.from({ length: 6 }, (_, i) => new THREE.Vector2(r * Math.cos((i * Math.PI) / 3), r * Math.sin((i * Math.PI) / 3))))
  hex.holes.push(new THREE.Path().absarc(0, 0, 1.5, 0, 2 * Math.PI))
  return new THREE.Mesh(new THREE.ExtrudeGeometry(hex, { depth: NUT.height, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2), material('acier'))
}

/** Carte micro SD (15 × 11 × 1 mm) dans le lecteur de la carte, côté prises. */
export const sdCard = (): THREE.Mesh => box(11, 1, 15, 16.8, 8, 61.7, 'plastique-noir')

const V2 = (x: number, y: number) => new THREE.Vector2(x, y)
const once = <K, T>(make: (k: K) => T) => {
  const made = new Map<K, T>()
  return (k: K): T => {
    if (!made.has(k)) made.set(k, make(k))
    return made.get(k)!
  }
}
/** Tige filetée M3 au pas de 0,5 mm (anneaux, pas une hélice), de y = 0 à y = -longueur. */
const thread = once((length: number): THREE.BufferGeometry => {
  const pts = [V2(0, -length), V2(1.1, -length)]
  for (let y = -length + 0.25; y < -0.1; y += 0.5) pts.push(V2(1.48, y), V2(1.2, Math.min(y + 0.25, 0)))
  pts.push(V2(1.2, 0))
  const geo = new THREE.LatheGeometry(pts, 20).toNonIndexed()
  geo.computeVertexNormals() // arêtes vives
  return geo
})
/** Tête cylindrique moletée M3 : 5,5 mm de diamètre, 3 mm de haut, six pans creux de 2,5 mm. */
const head = once((_: 'M3'): THREE.BufferGeometry[] => {
  const up = (shape: THREE.Shape, y: number, h: number) => new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2).translate(0, y, 0)
  const teeth = 40
  const knurl = new THREE.Shape(Array.from({ length: teeth * 2 }, (_, i) => V2(Math.cos((i * Math.PI) / teeth), Math.sin((i * Math.PI) / teeth)).multiplyScalar(i % 2 ? 2.58 : 2.75)))
  knurl.holes.push(new THREE.Path().absarc(0, 0, 2, 0, 2 * Math.PI))
  const socket = new THREE.Shape().absarc(0, 0, 1.56, 0, 2 * Math.PI)
  socket.holes.push(new THREE.Path(Array.from({ length: 6 }, (_, i) => V2(1.443 * Math.cos((i * Math.PI) / 3), 1.443 * Math.sin((i * Math.PI) / 3)))))
  return [
    up(knurl, 0.4, 1.95),
    up(socket, 1.6, 1.4),
    new THREE.LatheGeometry([V2(0, 0), V2(2.6, 0), V2(2.66, 0.08), V2(2.66, 0.4), V2(2, 0.4)], 40), // bande lisse sous la tête
    new THREE.LatheGeometry([V2(2, 2.35), V2(2.68, 2.35), V2(2.68, 2.6), V2(2.6, 2.82), V2(2.42, 2.96), V2(2.2, 3), V2(1.55, 3)], 40), // bord arrondi
  ]
})
const socketFloor = new THREE.CylinderGeometry(1.5, 1.5, 0.1, 20).translate(0, 1.58, 0)

/** Vis M3 à tête cylindrique moletée, à six pans creux ; origine sous la tête, pointe vers -y. */
export const screw = (length: number): THREE.Group => {
  const g = new THREE.Group()
  const steel = material('acier')
  g.add(new THREE.Mesh(thread(length), steel), ...head('M3').map((geo) => new THREE.Mesh(geo, steel)), new THREE.Mesh(socketFloor, steel))
  return g
}
