import * as THREE from 'three'
import { fuse, hexagon, print, text, threadedRod } from '#lib/three'
import { FEET, PLY } from './calc/layout.ts'
import { CHARGER, CUBE, ELBOW, JOIN, PLUG, SLACK, STOP } from './calc/mains.ts'
import { STRIP } from './calc/plates.ts'

// Pièces du 230 V et pieds, dessinés d'après les images des annonces.

type Matters = Record<'steel' | 'bolt' | 'brushed' | 'black' | 'mark' | 'red' | 'white', THREE.Material>
const kit = () => {
  const g = new THREE.Group()
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m)
    o.position.set(x, y, z)
    g.add(o)
    return o
  }
  /** Cylindre le long de z. */
  const rod = (r: number, l: number, m: THREE.Material, x: number, y: number, z: number, sides = 32) => add(new THREE.CylinderGeometry(r, r, l, sides).rotateX(Math.PI / 2), m, x, y, z)
  return { g, add, rod }
}
const rounded = (w: number, h: number, r: number) => {
  const s = new THREE.Shape()
  for (const [i, [x, y]] of [[1, 1], [-1, 1], [-1, -1], [1, -1]].entries()) s.absarc(x * (w / 2 - r), y * (h / 2 - r), r, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2, false)
  return s.closePath(), s
}

/** Interrupteur d'arrêt d'urgence ; dos en z = 0, milieu en y = 0. */
export const createStop = (M: Matters): THREE.Group => {
  const { g, add, rod } = kit()
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2b01e, roughness: 0.45 })
  const green = new THREE.MeshStandardMaterial({ color: 0x1d9c4b, roughness: 0.4 })
  const { width: w, height: h, depth: d } = STOP
  add(new THREE.ExtrudeGeometry(rounded(w, h, 7), { depth: d - 2, bevelThickness: 1, bevelSize: 1, bevelSegments: 2, bevelOffset: -1 }), M.black, 0, 0, 1)
  for (const k of [-1, 1]) add(new THREE.ExtrudeGeometry(rounded(18, 16, 6), { depth: 4, bevelEnabled: false }), M.black, 0, k * (h / 2 + 5), 0)
  const plate = new THREE.Shape([[-13, 30], [13, 30], [24, 12], [24, -12], [13, -30], [-13, -30], [-24, -12], [-24, 12]].map(([x, y]) => new THREE.Vector2(x, y)))
  add(new THREE.ExtrudeGeometry(plate, { depth: 5, bevelThickness: 1, bevelSize: 1, bevelSegments: 2 }), yellow, 0, -2, d)
  add(new THREE.BoxGeometry(24, 19, 8), green, 0, 9, d + 7)
  add(new THREE.BoxGeometry(24, 19, 8), M.red, 0, -13, d + 6)
  add(new THREE.BoxGeometry(8, 1.6, 0.4), M.white, 0, 9, d + 11.2)
  for (const y of [h / 2 - 6, -h / 2 + 8]) rod(3, 1, M.brushed, 0, y, d + 0.5)
  // clapet rouge : ouvert autour du bouton vert, il pousse le rouge
  const flap = new THREE.Shape([[-38, 46], [-24, 46], [-19, -3], [19, -3], [24, 46], [38, 46], [42, -56], [36, -64], [-36, -64], [-42, -56]].map(([x, y]) => new THREE.Vector2(x, y)))
  const lid = new THREE.Group()
  lid.add(new THREE.Mesh(new THREE.ExtrudeGeometry(flap, { depth: 4, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 2 }), M.red))
  lid.position.set(0, 0, d + 13)
  lid.rotation.x = -0.06
  g.add(lid)
  for (const k of [-1, 1]) {
    add(new THREE.BoxGeometry(6, 12, 20), M.red, k * 34, 41, d + 9)
    add(new THREE.CylinderGeometry(7, 7, 6, 6), M.black, k * STOP.glands, -h / 2 - 3, d / 2)
    add(new THREE.CylinderGeometry(5.2, 6.6, 12, 24), M.black, k * STOP.glands, -h / 2 - 12, d / 2)
  }
  fuse(g)
  const off = print(60, 24, 0, -26, d + 22, (c) => text(c, 'OFF', 8, 19, 21, '#ffffff', 800))
  off.rotation.set(-0.06, 0, 0)
  g.add(off)
  return g
}

/** Serflex serré, à plat dans y = 0 : `half` : demi-largeur tenue ; de z = `front` à `back`. Tête devant, sur le côté, le bout coupé qui dépasse. */
const tie = (M: Matters, half: number, front: number, back: number): THREE.Group => {
  const { g, add } = kit()
  const [wide, thick] = [4.6, 1.1]
  // contour vu de dessus (x, z) : coins ronds devant, vifs derrière, contre le bois
  const loop = (e: number, r: number): [number, number][] => {
    const [w, a, b] = [half + e, front - e, back + e]
    const round = (cx: number, from: number) => Array.from({ length: 7 }, (_, i): [number, number] => [cx + r * Math.cos(from + (i * Math.PI) / 12), a + r + r * Math.sin(from + (i * Math.PI) / 12)])
    return [[-w, b], ...round(-w + r, Math.PI), ...round(w - r, 1.5 * Math.PI), [w, b]]
  }
  const s = new THREE.Shape(loop(thick, 3).map(([x, z]) => new THREE.Vector2(x, z)))
  s.holes = [new THREE.Path(loop(0, 1.9).map(([x, z]) => new THREE.Vector2(x, z)))]
  // extrudé vers z, puis couché : z devient l'épaisseur, y la largeur du collier
  add(new THREE.ExtrudeGeometry(s, { depth: wide, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, wide / 2, 0), M.black)
  // tête : un cadre, et le cliquet au milieu
  const [hx, hz] = [half - 9, front - thick]
  for (const k of [-1, 1]) add(new THREE.BoxGeometry(7.5, 1.6, 5.2), M.black, hx, k * 3.1, hz - 2.6)
  for (const k of [-1, 1]) add(new THREE.BoxGeometry(1.8, 6, 5.2), M.black, hx + k * 2.85, 0, hz - 2.6)
  add(new THREE.BoxGeometry(2.2, 3.4, 3.4), M.black, hx - 0.9, 0, hz - 2)
  // bout coupé ras, et les crans de la bande
  add(new THREE.BoxGeometry(thick, wide, 8), M.black, hx + 1.2, 0, hz - 4)
  for (let i = 0; i < 12 && hx - 7 - i * 1.6 > -half + 3; i++) add(new THREE.BoxGeometry(0.5, 3, 0.3), M.black, hx - 7 - i * 1.6, 0, hz - 0.1)
  return g
}

/** Multiprise de trois, contre le fond de la niche (z = 0), prises vers -z ; x et y : ceux de la table. */
export const createStrip = (M: Matters): THREE.Group => {
  const { g, add, rod } = kit()
  const grey = new THREE.MeshStandardMaterial({ color: 0xc6c9cb, roughness: 0.6 })
  const { x, radius: r, depth: d, outlets, bottom } = STRIP
  const s = new THREE.Shape()
  const waist = Math.asin(21.5 / r)
  // à droite en descendant, à gauche en remontant : trois ronds qui se coupent, puis un bout carré
  s.moveTo(0, outlets[0] + r)
  outlets.forEach((y, i) => s.absarc(0, y, r, i ? waist : Math.PI / 2, i < 2 ? -waist : -0.75, true))
  s.lineTo(24, bottom + 4).lineTo(20, bottom).lineTo(-20, bottom).lineTo(-24, bottom + 4)
  for (const [i, y] of [...outlets.entries()].reverse()) s.absarc(0, y, r, i < 2 ? Math.PI + waist : Math.PI + 0.75, i ? Math.PI - waist : Math.PI / 2, true)
  s.holes = outlets.map((y) => new THREE.Path().absarc(0, y, 21, 0, 2 * Math.PI, true))
  const shell = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -d)
  add(shell, M.white, x)
  for (const y of outlets) {
    rod(21, d - 17, grey, x, y, -(d - 17) / 2)
    for (const k of [-1, 1]) rod(2.6, 0.4, M.mark, x + k * 9.5, y, -(d - 17) - 0.2, 16)
    rod(2.4, 14, M.brushed, x, y + 10, -(d - 17) - 7, 16)
  }
  // serflex, aux creux entre les prises
  for (const y of [(outlets[0] + outlets[1]) / 2, (outlets[1] + outlets[2]) / 2]) {
    tie(M, 23.4, -d - 0.1, PLY + 0.1).children.slice().forEach((o) => {
      o.position.add(new THREE.Vector3(x, y, 0))
      g.add(o)
    })
  }
  fuse(g)
  return g
}
/** Serflex passé dans deux trous d'une planche, écartés de `gap`, autour de câbles épais de `deep`. Origine : la face de la planche, câbles vers -z. */
export const createTie = (M: Matters, gap: number, deep: number): THREE.Group => tie(M, gap / 2 - 1, -deep - 0.3, PLY + 0.1)
/** Chargeur au port sur le bout, son adaptateur coudé et la fiche du câble, vers la gauche. Origine : son milieu. */
const brick = ({ width: w, height: h, depth: d }: { width: number; height: number; depth: number }, body: THREE.Material, M: Matters): THREE.Group => {
  const { g, add } = kit()
  add(new THREE.ExtrudeGeometry(rounded(w, h, 7), { depth: d - 2, bevelThickness: 1, bevelSize: 1, bevelSegments: 2, bevelOffset: -1 }).translate(0, 0, 1 - d / 2), body)
  const { out, thick, reach } = ELBOW
  const z = -d / 2 - out + thick / 2
  add(new THREE.BoxGeometry(9, 6, out - thick + 1), M.black, 0, 0, -d / 2 - (out - thick) / 2)
  add(new THREE.BoxGeometry(thick, 11, thick), M.black, 0, 0, z)
  add(new THREE.BoxGeometry(18, 11, thick), M.brushed, -thick / 2 - 9, 0, z)
  const end = thick / 2 + 18
  add(new THREE.BoxGeometry(reach - end, 10, 6.5), M.black, -(reach + end) / 2, 0, z)
  fuse(g)
  return g
}
export const createCharger = (M: Matters): THREE.Group => brick(CHARGER, M.black, M)
export const createCube = (M: Matters): THREE.Group => brick(CUBE, M.white, M)
/** Fiche de l'affleureuse, vers -z. */
export const createPlug = (M: Matters): THREE.Group => {
  const { g, rod, add } = kit()
  rod(PLUG.radius, PLUG.length - 12, M.black, 0, 0, -(PLUG.length - 12) / 2)
  add(new THREE.CylinderGeometry(PLUG.radius, 7, 12, 32).rotateX(Math.PI / 2), M.black, 0, 0, -PLUG.length + 6)
  for (const k of [-1, 1]) rod(2.4, 17, M.brushed, k * 9.5, 0, 8.5, 16)
  fuse(g)
  return g
}
/** Prise de l'interrupteur et fiche de la multiprise, l'une dans l'autre, le long de z ; origine : leur joint. */
export const createJoin = (M: Matters): THREE.Group => {
  const { g, rod, add } = kit()
  const [front, back] = [JOIN.front - JOIN.middle, JOIN.middle - JOIN.back]
  rod(JOIN.radius, front - 16, M.black, 0, 0, (front - 16) / 2, 40)
  add(new THREE.CylinderGeometry(7, JOIN.radius, 16, 40).rotateX(Math.PI / 2), M.black, 0, 0, front - 8)
  rod(19, back - 14, M.white, 0, 0, -(back - 14) / 2, 40)
  add(new THREE.CylinderGeometry(19, 6, 14, 40).rotateX(Math.PI / 2), M.white, 0, 0, -back + 7)
  fuse(g)
  return g
}
export const createSlack = (M: Matters): THREE.Group => {
  const { g, add } = kit()
  for (let i = 0; i < SLACK.turns; i++) add(new THREE.TorusGeometry(SLACK.radius - (i % 2) * 6.6, 3.3, 12, 64), M.white, 0, 0, (i >> 1) * 6.6)
  add(new THREE.BoxGeometry(18, 3, 21), M.black, 0, SLACK.radius - 3.3, 6.6)
  fuse(g)
  return g
}

/** Pied réglable ; y = 0 : l'établi. */
/** `pad` : socle et tige, qui montent et descendent ; `nuts` : écrous et rondelles contre le bois. */
export const createFoot = (M: Matters): { pad: THREE.Group; nuts: THREE.Group } => {
  const { g, add } = kit()
  const fixed = kit()
  const rubber = new THREE.MeshStandardMaterial({ color: 0xf06a1c, roughness: 0.8 })
  const { radius: r, base, total } = FEET
  // dessous des cales
  const rise = FEET.rise + FEET.up
  const stud = total - base
  const turned = (pts: number[][], m: THREE.Material) => add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48), m)
  turned([[0, 0], [r - 1, 0], [r, 1], [r, 7], [0, 7]], rubber)
  turned([[r - 0.4, 7], [r - 0.4, 17], [9, base - 0.1], [0, base]], M.bolt)
  const post = add(threadedRod(8, stud).clone(), M.bolt, 0, base, 0)
  post.name = 'tige'
  const nut = (y: number, h: number, to = fixed.add) => to(hexagon(13, h).clone(), M.bolt, 0, y, 0)
  const washer = (y: number) => fixed.add(new THREE.CylinderGeometry(8.5, 8.5, 1.6, 32), M.bolt, 0, y + 0.8, 0)
  nut(base, 6, add)
  // sous le bois, puis dessus
  nut(rise - 1.6 - 6, 6)
  washer(rise - 1.6)
  washer(rise + 2 * PLY)
  nut(rise + 2 * PLY + 1.6, 6.5)
  fuse(g)
  fuse(fixed.g)
  return { pad: g, nuts: fixed.g }
}
